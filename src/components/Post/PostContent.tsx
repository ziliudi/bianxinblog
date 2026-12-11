import { Box, alpha, Fade, IconButton, Tooltip } from '@mui/material';
import { ContentCopy, Check } from '@mui/icons-material';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import 'highlight.js/styles/github.css';
import 'katex/dist/katex.min.css';
import React, { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react';
import type { Components } from 'react-markdown';
import { useThemeStore } from '@/stores/themeStore';
import { useSiteStore } from '@/stores/siteStore';
import { resolveSpacingConfig } from '@/utils/spacingConfig';

import { ImageLightbox } from '@/components/Common/ImageLightbox';
import { LazyImage } from '@/components/Common/LazyImage';
import type { HeadingItem } from './TableOfContents';


/**
 * 将 ReactMarkdown 默认不会渲染的 HTML raw 节点转换为 HAST。
 * 使用浏览器的惰性 DOMParser 解析片段；脚本和事件属性不会被执行，
 * 后续仍必须经过 rehype-sanitize。
 */
function rehypeRawBrowser() {
  const safeStyleProperties = new Set([
    'color', 'background-color', 'font-size', 'font-weight', 'font-style',
    'text-align', 'text-decoration', 'text-indent', 'line-height',
    'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'width', 'max-width', 'min-width', 'height', 'max-height', 'vertical-align',
    'border', 'border-width', 'border-style', 'border-color', 'border-radius',
    'display', 'float', 'clear', 'list-style-type', 'white-space',
  ]);

  const toPropertyName = (name: string) => {
    if (name === 'class') return 'className';
    if (name === 'for') return 'htmlFor';
    return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  };

  const parseSafeStyle = (value: string) => {
    const style: Record<string, string> = {};
    for (const declaration of value.split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const name = declaration.slice(0, colon).trim().toLowerCase();
      const cssValue = declaration.slice(colon + 1).trim();
      if (
        !safeStyleProperties.has(name) ||
        !cssValue ||
        cssValue.length > 160 ||
        /[<>]|url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:|-moz-binding/i.test(cssValue)
      ) continue;
      const property = name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
      style[property] = cssValue;
    }
    return Object.keys(style).length ? style : undefined;
  };

  const convertNode = (node: Node): any => {
    if (node.nodeType === Node.TEXT_NODE) {
      return { type: 'text', value: node.nodeValue || '' };
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const element = node as Element;
    const properties: Record<string, any> = {};
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc' || name === 'nonce') continue;
      if (name === 'style') {
        const safeStyle = parseSafeStyle(attribute.value);
        if (safeStyle) properties.style = safeStyle;
        continue;
      }
      const property = toPropertyName(name);
      properties[property] = ['width', 'height', 'tabindex', 'colspan', 'rowspan', 'cellpadding', 'cellspacing', 'border'].includes(name)
        ? Number.isFinite(Number(attribute.value)) ? Number(attribute.value) : attribute.value
        : attribute.value;
    }

    return {
      type: 'element',
      tagName: element.tagName.toLowerCase(),
      properties,
      children: Array.from(element.childNodes).map(convertNode).filter(Boolean),
    };
  };

  return (tree: any) => {
    // SSR 环境没有 DOMParser；保留 raw 节点交给 sanitize 移除，避免服务端渲染崩溃。
    if (typeof DOMParser === 'undefined') return;
    const visit = (parent: any) => {
      if (!Array.isArray(parent.children)) return;
      const next: any[] = [];
      for (const child of parent.children) {
        if (child.type === 'raw' && typeof child.value === 'string') {
          const parsed = new DOMParser().parseFromString(child.value, 'text/html');
          next.push(...Array.from(parsed.body.childNodes).map(convertNode).filter(Boolean));
        } else {
          visit(child);
          next.push(child);
        }
      }
      parent.children = next;
    };
    visit(tree);
  };
}

/** 仅允许常见可信视频平台的 iframe，其他嵌入节点交由安全过滤移除。 */
function rehypeAllowSafeEmbeds() {
  const allowedHosts = new Set([
    'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com',
    'youtube-nocookie.com', 'player.vimeo.com',
  ]);
  return (tree: any) => {
    const visit = (parent: any) => {
      if (!Array.isArray(parent.children)) return;
      parent.children = parent.children.filter((child: any) => {
        if (child.type === 'element' && child.tagName === 'iframe') {
          try {
            const url = new URL(String(child.properties?.src || ''));
            if (url.protocol !== 'https:' || !allowedHosts.has(url.hostname)) return false;
          } catch {
            return false;
          }
        }
        visit(child);
        return true;
      });
    };
    visit(tree);
  };
}

interface PostContentProps {
  content: string;
  onHeadingsExtracted?: (headings: HeadingItem[]) => void;
}

const headingLevels = [1, 2, 3, 4, 5, 6] as const;

/** 将 React children 扁平化为纯文本，用于生成稳定且可读的标题 id */
function flattenText(
  children: React.ReactNode,
  out: string[] = []
): string[] {
  Children.forEach(children, (child) => {
    if (child == null || typeof child === 'boolean') return;
    if (typeof child === 'string' || typeof child === 'number') {
      out.push(String(child).trim());
    } else if (isValidElement<{ children?: React.ReactNode }>(child)) {
      flattenText(child.props?.children, out);
    }
  });
  return out;
}

/** 生成 URL/选择器安全的 slug；保留中文汉字 */
function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'heading'
  );
}

/**
 * 生成【稳定的、跨渲染一致】的标题 id。
 *
 * 关键：每个渲染周期开始时都重置出现次数的计数。
 * 因为 remark-math / rehype-katex 是异步动态加载的，插件就绪后会触发
 * ReactMarkdown 二次渲染。若计数在渲染间累积（只用 content 变化时重置），
 * 二次渲染会把同一批标题的 id 依次递增（...-1、...-2），导致目录里
 * 已提取的旧 id 在 DOM 中再也找不到，点击锚点全部失效。
 * 这里改为“每次渲染清零”，则首次渲染与二次渲染生成的 id 数组完全一致。
 */
function useHeadingIds() {
  const seenRef = useRef<Record<string, number>>({});

  // 直接在当前渲染周期对齐：保证本次渲染内所有标题 id 从同一基线推导
  seenRef.current = {};

  return {
    getId: (text: string, level: number) => {
      const base = `toc-heading-${level}-${slugify(text)}`;
      const count = seenRef.current[base] || 0;
      seenRef.current[base] = count + 1;
      return count === 0 ? base : `${base}-${count}`;
    },
  };
}

function extractHeadings(root: HTMLElement | null): HeadingItem[] {
  if (!root) return [];
  const elements = root.querySelectorAll('h1, h2, h3, h4, h5, h6');
  return Array.from(elements).map((el) => ({
    id: el.id,
    text: el.textContent?.trim() || '',
    level: parseInt(el.tagName[1], 10),
  }));
}

function useHighlightTheme() {
  const { mode } = useThemeStore();

  useEffect(() => {
    const linkId = 'hljs-theme';
    let link = document.getElementById(linkId) as HTMLLinkElement | null;
    const themeHref =
      mode === 'dark'
        ? 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css'
        : 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css';

    if (!link) {
      link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    link.href = themeHref;
  }, [mode]);
}

function PreBlock({ children }: { children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);

  const handleCopy = async () => {
    // 直接从渲染后的 DOM 取纯文本，避免语法高亮把 code 的 children
    // 变成 <span> 元素数组时 String() 得到 "[object Object]"
    const codeText = preRef.current?.textContent ?? '';
    if (!codeText) return;
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 复制失败静默处理
    }
  };

  return (
    <Box sx={{ position: 'relative' }}>
      <Tooltip title={copied ? '已复制' : '复制代码'} arrow placement="left">
        <IconButton
          onClick={handleCopy}
          size="small"
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            zIndex: 2,
            color: 'text.secondary',
            bgcolor: (theme) => alpha(theme.palette.background.paper, 0.7),
            backdropFilter: 'blur(4px)',
            '&:hover': {
              bgcolor: (theme) => alpha(theme.palette.background.paper, 0.9),
              color: 'primary.main',
            },
          }}
        >
          {copied ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
        </IconButton>
      </Tooltip>
      <pre ref={preRef} style={{ margin: 0 }}>{children}</pre>
    </Box>
  );
}

export function PostContent({ content, onHeadingsExtracted }: PostContentProps) {
  useHighlightTheme();
  const { getId } = useHeadingIds();
  const rootRef = useRef<HTMLDivElement>(null);
  const enableLatex = useSiteStore((s) => s.config.enableLatex ?? false);
  const imageDisplayMode = useSiteStore((s) => s.config.imageDisplayMode ?? 'fixed');
  const spacing = resolveSpacingConfig(useSiteStore((s) => s.config.spacing));
  const [latexPlugins, setLatexPlugins] = useState<{
    remarkMath: unknown;
    rehypeKatex: unknown;
  } | null>(null);

  // 动态加载 KaTeX 插件
  useEffect(() => {
    if (!enableLatex) {
      setLatexPlugins(null);
      return;
    }
    let cancelled = false;
    Promise.all([
      import('remark-math'),
      import('rehype-katex'),
    ]).then(([rm, rk]) => {
      if (!cancelled) {
        setLatexPlugins({ remarkMath: rm.default, rehypeKatex: rk.default });
      }
    });
    return () => { cancelled = true; };
  }, [enableLatex]);

  const sanitizeSchema = useMemo(() => {
    const mathTags = enableLatex ? [
      'math', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mroot',
      'mrow', 'mtable', 'mtr', 'mtd', 'merror', 'mpadded', 'mphantom',
      'menclose', 'annotation', 'semantics', 'mprescripts', 'none', 'mtext',
    ] : [];
    return {
      ...defaultSchema,
      tagNames: [
        ...(defaultSchema.tagNames || []),
        'div', 'span', 'figure', 'figcaption', 'picture', 'source',
        'video', 'audio', 'iframe',
        ...mathTags,
      ],
      attributes: {
        ...defaultSchema.attributes,
        '*': [...((defaultSchema.attributes && defaultSchema.attributes['*']) || []), 'className', 'title', 'style', 'align', 'dir', 'lang'],
        img: [...((defaultSchema.attributes && defaultSchema.attributes.img) || []), 'width', 'height', 'loading', 'decoding', 'srcSet'],
        iframe: ['src', 'width', 'height', 'title', 'allow', 'allowFullScreen', 'loading', 'referrerPolicy'],
        video: ['src', 'poster', 'width', 'height', 'controls', 'loop', 'muted', 'preload'],
        audio: ['src', 'controls', 'loop', 'muted', 'preload'],
        source: ['src', 'srcSet', 'type', 'media'],
        table: [...((defaultSchema.attributes && defaultSchema.attributes.table) || []), 'width', 'border', 'cellPadding', 'cellSpacing'],
        td: [...((defaultSchema.attributes && defaultSchema.attributes.td) || []), 'colSpan', 'rowSpan', 'width', 'height', 'align', 'valign'],
        th: [...((defaultSchema.attributes && defaultSchema.attributes.th) || []), 'colSpan', 'rowSpan', 'width', 'height', 'align', 'valign'],
        // 允许 KaTeX 输出的 span 携带 className（如 katex, katex-mathml, katex-html 等）
        span: [...((defaultSchema.attributes && defaultSchema.attributes['*']) || []), 'className', 'style', 'ariaHidden'],
        // 允许 MathML 元素携带 className
        math: ['xmlns', 'display', 'className'],
        annotation: ['encoding', 'className'],
        mrow: ['className'],
        mi: ['className'],
        mo: ['className'],
        mn: ['className'],
        msup: ['className'],
        msub: ['className'],
        mfrac: ['className'],
        msqrt: ['className'],
        mroot: ['className'],
        mtext: ['className'],
      },
    };
  }, [enableLatex]);

  const remarkPlugins = useMemo(() => {
    const plugins = [remarkGfm];
    if (latexPlugins?.remarkMath) {
      // 显式启用 $ 行内公式和 $$ 块级公式
      plugins.push([latexPlugins.remarkMath, {
        inlineMath: [['$', '$'], ['\\(', '\\)']],
        displayMath: [['$$', '$$'], ['\\[', '\\]']]
      }] as any);
    }
    return plugins;
  }, [latexPlugins]);

  const rehypePlugins = useMemo(() => {
    const plugins: any[] = [];
    if (latexPlugins?.rehypeKatex) {
      plugins.push([latexPlugins.rehypeKatex, { output: 'html' }]);
    }
    // ReactMarkdown 默认不解析 raw HTML；先转为 HAST，再限制 iframe 来源并安全过滤。
    plugins.push(rehypeRawBrowser);
    plugins.push(rehypeAllowSafeEmbeds);
    plugins.push([rehypeSanitize, sanitizeSchema]);
    plugins.push(rehypeHighlight);
    return plugins;
  }, [latexPlugins, sanitizeSchema]);

  const [lightbox, setLightbox] = useState<{ open: boolean; src: string; alt: string }>({
    open: false,
    src: '',
    alt: '',
  });

  useEffect(() => {
    // DOM 渲染完成后提取标题信息，供目录组件使用
    if (!rootRef.current) return;
    const headings = extractHeadings(rootRef.current);
    onHeadingsExtracted?.(headings);
    // latexPlugins 变化表示 KaTeX 已异步加载完毕并重新渲染，
    // 此时依赖最新的 DOM 重新提取一遍标题锚点，保证 id 与最终渲染一致
  }, [content, onHeadingsExtracted, latexPlugins]);
  const headingComponents: Components = {};
  headingLevels.forEach((level) => {
    const Tag = `h${level}` as keyof React.JSX.IntrinsicElements;
    const Heading = ({
      children,
      ...props
    }: { children?: React.ReactNode; [key: string]: unknown }) => (
      <Tag id={getId(flattenText(children).join(' '), level)} {...props}>
        {children}
      </Tag>
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (headingComponents as any)[Tag] = Heading;
  });

  return (
    <Fade in timeout={400}>
      <Box
        ref={rootRef}
        className="markdown-body"
        sx={{
          color: 'text.primary',
        fontFamily: '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif',
        lineHeight: { xs: 1.9, md: 2.0 },
        fontSize: { xs: '1.02rem', md: '1.1rem' },
        letterSpacing: '0.015em',
        '& h1, & h2, & h3, & h4, & h5, & h6': { fontFamily: '"Noto Serif SC", "Songti SC", "STSong", serif' },
        '& h1, & h2, & h3, & h4, & h5, & h6': {
          mt: { xs: `${spacing.articleHeadingGap.mobile}px`, md: `${spacing.articleHeadingGap.desktop}px` },
          mb: 2,
          fontWeight: 700,
          color: 'text.primary',
          overflowWrap: 'break-word',
        },
        '& h1': { fontSize: { xs: '1.5rem', md: '2rem' } },
        '& h2': {
          fontSize: { xs: '1.3rem', md: '1.65rem' },
          pl: 1.5,
          borderLeft: '3px solid',
          borderColor: 'primary.main',
        },
        '& h3': { fontSize: { xs: '1.125rem', md: '1.3rem' } },
        '& p': {
          mb: { xs: `${Math.max(spacing.articleParagraphGap.mobile, 16)}px`, md: `${Math.max(spacing.articleParagraphGap.desktop, 20)}px` },
          overflowWrap: 'break-word',
          whiteSpace: 'pre-wrap',
        },
        '& a': {
          color: 'primary.main',
          textDecoration: 'none',
          borderBottom: '1px solid transparent',
          '&:hover': {
            borderColor: 'primary.main',
          },
        },
        '& ul, & ol': {
          pl: 3,
          mb: 2,
        },
        '& li': {
          mb: 0.75,
          overflowWrap: 'break-word',
        },
        '& blockquote': {
          borderLeft: '4px solid',
          borderColor: 'primary.main',
          pl: 2,
          py: 0.5,
          my: 2,
          backgroundColor: (theme) =>
            alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.05 : 0.1),
          borderRadius: (theme) => `0 ${theme.shape.borderRadius}px ${theme.shape.borderRadius}px 0`,
          fontStyle: 'italic',
          overflowWrap: 'break-word',
        },
        '& code': {
          backgroundColor: (theme) =>
            theme.palette.mode === 'light'
              ? alpha(theme.palette.primary.main, 0.08)
              : alpha(theme.palette.primary.main, 0.12),
          color: 'text.primary',
          padding: '2px 6px',
          borderRadius: 1,
          fontFamily: '"Fira Code", monospace',
          fontSize: '0.9em',
        },
        '& pre': {
          backgroundColor: (theme) =>
            theme.palette.mode === 'light'
              ? alpha(theme.palette.primary.main, 0.08)
              : alpha(theme.palette.primary.main, 0.12),
          borderRadius: 1,
          p: 2,
          overflow: 'auto',
          mb: 2,
          '& code': {
            backgroundColor: 'transparent',
            color: 'inherit',
            padding: 0,
            fontSize: '0.9rem',
          },
          '& code.hljs': {
            backgroundColor: 'transparent !important',
          },
        },
        '& img': {
          maxWidth: '100%',
          borderRadius: 1,
          my: 2,
        },
        '& hr': {
          border: 'none',
          borderTop: '1px solid',
          borderColor: 'divider',
          my: 4,
        },
        '& .table-wrapper': {
          overflowX: 'auto',
          overflowY: 'hidden',
          maxWidth: '100%',
          mb: 2,
          borderRadius: 1,
          border: '1px solid',
          borderColor: 'divider',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'thin',
          '&::-webkit-scrollbar': {
            height: 8,
          },
          '&::-webkit-scrollbar-track': {
            backgroundColor: (theme) => alpha(theme.palette.divider, 0.3),
            borderRadius: 1,
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.3),
            borderRadius: 1,
            '&:hover': {
              backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.5),
            },
          },
        },
        '& table': {
          width: 'auto',
          minWidth: '100%',
          borderCollapse: 'collapse',
          '& th, & td': {
            border: '1px solid',
            borderColor: 'divider',
            p: 1.5,
            textAlign: 'left',
            whiteSpace: 'nowrap',
          },
          '& th': {
            backgroundColor: (theme) =>
              alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.08 : 0.15),
            fontWeight: 700,
          },
        },
        // ========== KaTeX 公式排版 ==========
        // 块级公式容器：溢出滚动 + 间距 + 背景区分
        '& .katex-display': {
          overflow: 'auto hidden',
          overflowWrap: 'normal',
          my: 2.5,
          py: 2,
          px: 2.5,
          backgroundColor: (theme) =>
            alpha(theme.palette.background.default, theme.palette.mode === 'light' ? 0.4 : 0.3),
          borderRadius: 1,
          borderLeft: '3px solid',
          borderColor: 'primary.main',
          scrollbarWidth: 'thin',
          '&::-webkit-scrollbar': {
            height: 6,
          },
          '&::-webkit-scrollbar-track': {
            backgroundColor: 'transparent',
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: (theme) => alpha(theme.palette.divider, 0.5),
            borderRadius: 3,
          },
        },
        // 包含行内公式的段落增加行高，避免上下标重叠
        '& p:has(.katex)': {
          lineHeight: 2.2,
        },
        // KaTeX 继承父级文字颜色，解决深色模式黑字问题
        // vertical-align 补偿 1.21em 字号导致的基线偏移
        '& .katex': {
          fontFeatureSettings: '"kern"',
          color: 'inherit',
          verticalAlign: '-0.2em',
        },
      }}
    >
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={{
          ...headingComponents,
          pre: PreBlock,
          a: ({ href, node, children, ...props }) => {
            // http(s)、mailto、tel、锚点(#) → 新标签打开并加安全属性；
            // 站内相对路径(/xxx, ./xxx, ../xxx) 保持当前页跳转。
            const openInNewTab = /^(https?:|mailto:|tel:|#)/i.test(href || '');
            return (
              <a
                href={href}
                target={openInNewTab ? '_blank' : undefined}
                rel={openInNewTab ? 'noopener noreferrer' : undefined}
                {...props}
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <Box
              className="table-wrapper"
              onTouchMove={(e) => e.stopPropagation()}
            >
              <table>{children}</table>
            </Box>
          ),
          img: ({ src, alt }) =>
            imageDisplayMode === 'natural' ? (
              // 自然模式：用 LazyImage，图片按真实比例渲染、完整显示、不强制固定占位。
              // 长图宽度自动收窄、长度完整可见，视觉上最贴合原图。
              <Box
                component="span"
                sx={{ display: 'block', width: '100%', cursor: 'zoom-in' }}
                onClick={() => src && setLightbox({ open: true, src, alt: alt || '' })}
              >
                <LazyImage
                  src={src}
                  alt={alt || ''}
                  objectFit="contain"
                  placeholder="color"
                  style={{
                    display: 'block',
                    width: 'auto',
                    height: 'auto',
                    maxWidth: '100%',
                    maxHeight: '80vh',
                    margin: '0 auto',
                    borderRadius: 1,
                  }}
                />
              </Box>
            ) : (
              // 固定模式（默认）：传统塌陷盒，外层只给定宽和 padding-top
              // （固定 4/3 比例），高度 = 宽度 * 3/4，完全由本元素自身宽度决定，
              // 不依赖任何父级高度。这是最可靠的“固定占位区”——图片加载前后
              // 高度都恒定，目录锚点永远算得准。
              <Box
                component="span"
                sx={{
                  display: 'block',
                  width: '100%',
                  paddingTop: '75%',
                  position: 'relative',
                  overflow: 'hidden',
                  borderRadius: 1,
                  bgcolor: (theme) => alpha(theme.palette.background.paper, 0.05),
                  cursor: 'zoom-in',
                }}
                onClick={() => src && setLightbox({ open: true, src, alt: alt || '' })}
              >
                {/* 图片绝对定位于 4/3 区域内，objectFit: contain 保证整张图完整显示、
                    不会溢出、不会被裁剪；区域恒定所以绝不往外顶 */}
                <Box
                  component="img"
                  src={src}
                  alt={alt || ''}
                  loading="lazy"
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    maxWidth: '100%',
                    maxHeight: '100%',
                  }}
                />
              </Box>
            ),
        }}
      >
        {content}
      </ReactMarkdown>
      <ImageLightbox
        open={lightbox.open}
        src={lightbox.src}
        alt={lightbox.alt}
        onClose={() => setLightbox((prev) => ({ ...prev, open: false }))}
      />
    </Box>
    </Fade>
  );
}
