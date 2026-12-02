import { useEffect, useRef, useState } from 'react';
import { Box, Paper, Typography, FormControlLabel, Switch, alpha, Fade, Button, Divider, LinearProgress } from '@mui/material';
import { useSiteStore } from '@/stores/siteStore';
import { Loading } from '@/components/Common/Loading';
import { FloatingSaveButton } from '@/components/Common/FloatingSaveButton';
import { useSnackbar } from 'notistack';
import { apiGet, apiPost } from '@/api/client';

interface BackupPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_base64?: string;
  status: 'published' | 'draft';
  views: number;
  reading_time: number;
  created_at: string;
  updated_at: string;
  tags?: Array<{ name: string; slug?: string; color?: string }>;
}

interface BackupPayload {
  format?: string;
  version?: number;
  posts: BackupPost[];
  tags?: Array<{ id: number; name: string; slug: string; color?: string }>;
  postTags?: Array<{ post_id: number; tag_id: number }>;
}

const importedImageCache = new Map<string, string>();

function parseBloggerXml(xml: string): BackupPost[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML 文件格式错误，无法解析');

  // Blogger Takeout may use a default Atom namespace or prefixed Atom tags.
  const byLocalName = (root: Element | Document, name: string): Element[] =>
    Array.from(root.getElementsByTagNameNS('*', name));
  const textOf = (root: Element, name: string): string =>
    byLocalName(root, name)[0]?.textContent?.trim() || '';

  const entries = byLocalName(doc, 'entry');
  const posts: BackupPost[] = [];
  for (const entry of entries) {
    const categories = byLocalName(entry, 'category');
    const categoryTerms = categories.map((node) => node.getAttribute('term') || '');
    const entryId = textOf(entry, 'id');
    const bloggerTypeAttribute = Array.from(entry.attributes).find((attribute) =>
      attribute.localName.toLowerCase() === 'type' &&
      (attribute.namespaceURI || attribute.name).toLowerCase().includes('blogger')
    )?.value;
    const bloggerTypeElement = byLocalName(entry, 'type').find((node) =>
      (node.namespaceURI || node.prefix || '').toLowerCase().includes('blogger')
    )?.textContent?.trim();
    const bloggerType = (bloggerTypeAttribute || bloggerTypeElement || '').toUpperCase();

    const explicitlyPost = bloggerType === 'POST' ||
      categoryTerms.some((term) => /#post\b|\/post\b/i.test(term));
    const explicitlyNotPost = ['PAGE', 'COMMENT', 'TEMPLATE'].includes(bloggerType) ||
      categoryTerms.some((term) => /#(?:page|comment|template)\b|\/(?:page|comment|template)\b/i.test(term)) ||
      /\.comment-|\/comment\//i.test(entryId);

    // Some Takeout Atom variants omit the Blogger kind category. Their post
    // IDs contain ".post-" while page IDs contain ".page-".
    const inferredPost = /\.post-[^/]+$/i.test(entryId) &&
      !/\.page-|\.comment-/i.test(entryId);
    if (explicitlyNotPost || !(explicitlyPost || inferredPost)) continue;

    const title = textOf(entry, 'title');
    const contentNode = byLocalName(entry, 'content')[0];
    const content = contentNode?.textContent || '';
    if (!title || !content) continue;

    const published = textOf(entry, 'published') || textOf(entry, 'updated') || new Date().toISOString();
    const updated = textOf(entry, 'updated') || published;
    const draftNode = byLocalName(entry, 'draft').find((node) =>
      (node.namespaceURI || '').includes('atom/app')
    ) || byLocalName(entry, 'control').flatMap((node) => byLocalName(node, 'draft'))[0];
    const draft = draftNode?.textContent?.trim().toLowerCase() === 'yes';
    const tags = categoryTerms
      .filter((term) => term && !/#(?:post|page|template|comment)\b|\/(?:post|page|template|comment)\b/i.test(term))
      .map((name) => ({ name }));
    const image = content.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1] || '';
    const slugPart = entryId.split('-').pop() || '';
    const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `blogger-${posts.length + 1}`;
    posts.push({
      id: posts.length + 1,
      title,
      slug: `${slug}-${slugPart.replace(/[^a-zA-Z0-9]/g, '').slice(-8) || posts.length + 1}`,
      excerpt: content.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 160),
      content,
      cover_base64: image,
      status: draft ? 'draft' : 'published',
      views: 0,
      reading_time: Math.max(1, Math.ceil(content.length / 300)),
      created_at: published,
      updated_at: updated,
      tags,
    });
  }
  if (!posts.length) {
    throw new Error(`没有识别到博文（Atom entry 数量：${entries.length}）。该文件结构可能与当前解析规则不同，请提供 feed.atom 以便精确适配。`);
  }
  return posts;
}

async function localizeExternalImages(post: BackupPost): Promise<BackupPost> {
  const urls = new Set<string>();
  const imageTags = post.content.match(/<(?:img|source)\b[^>]*>/gi) || [];
  for (const tag of imageTags) {
    const attrs = tag.match(/(?:src|data-src|data-original|srcset)\s*=\s*["']([^"']+)["']/gi) || [];
    for (const attr of attrs) {
      const value = attr.slice(attr.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
      for (const candidate of value.split(',')) {
        const url = candidate.trim().split(/\s+/)[0];
        if (/^https?:\/\//i.test(url) && !url.includes('/api/v1/media/')) urls.add(url);
      }
    }
  }
  const styleUrls = post.content.match(/url\(\s*["']?https?:\/\/[^)"']+["']?\s*\)/gi) || [];
  for (const style of styleUrls) {
    const url = style.replace(/^url\(\s*["']?|["']?\s*\)$/gi, '');
    if (!url.includes('/api/v1/media/')) urls.add(url);
  }
  if (post.cover_base64 && /^https?:\/\//i.test(post.cover_base64) && !post.cover_base64.includes('/api/v1/media/')) {
    urls.add(post.cover_base64);
  }
  const replacements = new Map<string, string>();
  for (const url of urls) {
    const cached = importedImageCache.get(url);
    if (cached) {
      replacements.set(url, cached);
      continue;
    }
    try {
      const result = await apiPost<{ url: string }>('/api/v1/admin/posts/import-image', { url });
      if (result.code === 0 && result.data?.url) {
        replacements.set(url, result.data.url);
        importedImageCache.set(url, result.data.url);
      }
    } catch {
      // 下载失败时保留原始链接，避免丢失文章图片。
    }
  }
  let content = post.content;
  for (const [original, local] of replacements) content = content.split(original).join(local);
  const cover = post.cover_base64 && replacements.has(post.cover_base64) ? replacements.get(post.cover_base64) : post.cover_base64;
  return { ...post, content, cover_base64: cover };
}

export function AdvancedSettings() {
  const { enqueueSnackbar } = useSnackbar();
  const site = useSiteStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lazyLoadMedia, setLazyLoadMedia] = useState(site.config.lazyLoadMedia ?? false);
  const [initialLazyLoadMedia, setInitialLazyLoadMedia] = useState(site.config.lazyLoadMedia ?? false);
  const [enableLatex, setEnableLatex] = useState(site.config.enableLatex ?? false);
  const [initialEnableLatex, setInitialEnableLatex] = useState(site.config.enableLatex ?? false);
  const [disableSmoothScroll, setDisableSmoothScroll] = useState(site.config.disableSmoothScroll ?? false);
  const [initialDisableSmoothScroll, setInitialDisableSmoothScroll] = useState(site.config.disableSmoothScroll ?? false);
  const [imageDisplayMode, setImageDisplayMode] = useState(site.config.imageDisplayMode ?? 'fixed');
  const [initialImageDisplayMode, setInitialImageDisplayMode] = useState(site.config.imageDisplayMode ?? 'fixed');
  const [enableDashboardStats, setEnableDashboardStats] = useState(site.config.enableDashboardStats ?? true);
  const [initialEnableDashboardStats, setInitialEnableDashboardStats] = useState(site.config.enableDashboardStats ?? true);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!site.loaded);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupProgress, setBackupProgress] = useState('');

  useEffect(() => {
    if (site.loaded) {
      setLoading(false);
      setLazyLoadMedia(site.config.lazyLoadMedia ?? false);
      setInitialLazyLoadMedia(site.config.lazyLoadMedia ?? false);
      setEnableLatex(site.config.enableLatex ?? false);
      setInitialEnableLatex(site.config.enableLatex ?? false);
      setDisableSmoothScroll(site.config.disableSmoothScroll ?? false);
      setInitialDisableSmoothScroll(site.config.disableSmoothScroll ?? false);
      setImageDisplayMode(site.config.imageDisplayMode ?? 'fixed');
      setInitialImageDisplayMode(site.config.imageDisplayMode ?? 'fixed');
      setEnableDashboardStats(site.config.enableDashboardStats ?? true);
      setInitialEnableDashboardStats(site.config.enableDashboardStats ?? true);
    }
  }, [site.loaded, site.config.lazyLoadMedia, site.config.enableLatex, site.config.disableSmoothScroll, site.config.imageDisplayMode, site.config.enableDashboardStats]);

  const isDirty =
    lazyLoadMedia !== initialLazyLoadMedia ||
    enableLatex !== initialEnableLatex ||
    disableSmoothScroll !== initialDisableSmoothScroll ||
    imageDisplayMode !== initialImageDisplayMode ||
    enableDashboardStats !== initialEnableDashboardStats;

  const handleSave = async () => {
    setSaving(true);
    const ok = await site.saveConfig({ lazyLoadMedia, enableLatex, disableSmoothScroll, imageDisplayMode, enableDashboardStats });
    setSaving(false);
    if (ok) {
      setInitialLazyLoadMedia(lazyLoadMedia);
      setInitialEnableLatex(enableLatex);
      setInitialDisableSmoothScroll(disableSmoothScroll);
      setInitialImageDisplayMode(imageDisplayMode);
      setInitialEnableDashboardStats(enableDashboardStats);
      enqueueSnackbar('高级设置已保存', { variant: 'success' });
    } else {
      enqueueSnackbar('保存失败，请稍后再试', { variant: 'error' });
    }
  };

  const handleExport = async () => {
    setBackupBusy(true);
    setBackupProgress('正在读取文章和标签…');
    try {
      const response = await apiGet<BackupPayload>('/api/v1/admin/posts/backup');
      if (response.code !== 0 || !response.data) throw new Error(response.msg || '备份导出失败');
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `xinblog-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      enqueueSnackbar(`备份导出成功，共 ${response.data.posts.length} 篇文章`, { variant: 'success' });
      setBackupProgress('');
    } catch (error) {
      enqueueSnackbar(error instanceof Error ? error.message : '备份导出失败', { variant: 'error' });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImport = async (file?: File) => {
    if (!file) return;
    setBackupBusy(true);
    try {
      setBackupProgress('正在读取备份文件…');
      const raw = await file.text();
      let posts: BackupPost[];
      if (/\.(xml|atom)$/i.test(file.name) || raw.trimStart().startsWith('<?xml') || raw.includes('<feed')) {
        posts = parseBloggerXml(raw);
      } else {
        const parsed = JSON.parse(raw) as BackupPayload;
        if (!Array.isArray(parsed.posts)) throw new Error('不是有效的 XinBlog JSON 备份文件');
        const tagMap = new Map((parsed.tags || []).map((tag) => [tag.id, tag] as const));
        const relations = new Map<number, string[]>();
        for (const relation of parsed.postTags || []) {
          const tag = tagMap.get(relation.tag_id);
          if (tag) relations.set(relation.post_id, [...(relations.get(relation.post_id) || []), tag.name]);
        }
        posts = parsed.posts.map((post) => ({
          ...post,
          tags: post.tags?.length ? post.tags : (relations.get(post.id) || []).map((name) => ({ name })),
        }));
      }
      if (!window.confirm(`识别到 ${posts.length} 篇文章。将导入文章并尽可能下载外链图片到 R2；相同 slug 的文章会跳过。是否继续？`)) return;
      let imageFailures = 0;
      const prepared: BackupPost[] = [];
      for (let index = 0; index < posts.length; index++) {
        setBackupProgress(`正在处理图片与文章：${index + 1}/${posts.length}`);
        const after = await localizeExternalImages(posts[index]);
        const remaining = after.content.match(/https?:\/\/[^"'\s<>),]+/gi) || [];
        imageFailures += remaining.filter((url) => !url.includes('/api/v1/media/')).length;
        prepared.push(after);
      }
      setBackupProgress('正在写入文章数据库…');
      let imported = 0;
      let skipped = 0;
      const errors: Array<{ title: string; message: string }> = [];
      for (let offset = 0; offset < prepared.length; offset += 200) {
        setBackupProgress(`正在写入数据库：${Math.min(offset + 200, prepared.length)}/${prepared.length}`);
        const result = await apiPost<{ imported: number; skipped: number; errors: Array<{ title: string; message: string }> }>('/api/v1/admin/posts/import', { posts: prepared.slice(offset, offset + 200) });
        if (result.code !== 0 || !result.data) throw new Error(result.msg || '导入失败');
        imported += result.data.imported;
        skipped += result.data.skipped;
        errors.push(...result.data.errors);
      }
      setBackupProgress('');
      enqueueSnackbar(`导入完成：成功 ${imported} 篇，跳过 ${skipped} 篇；未能本地化的图片链接 ${imageFailures} 个`, { variant: errors.length ? 'warning' : 'success', autoHideDuration: 10000 });
      if (errors.length) console.warn('XinBlog import errors', errors);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error) {
      enqueueSnackbar(error instanceof Error ? error.message : '导入失败', { variant: 'error', autoHideDuration: 10000 });
    } finally {
      setBackupBusy(false);
    }
  };

  if (loading) return <Loading />;

  return (
    <Fade in timeout={400}>
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, sm: 3 },
        borderRadius: 1,
        boxShadow: (theme) =>
          theme.palette.mode === 'light'
            ? `0 4px 20px ${alpha(theme.palette.primary.main, 0.08)}`
            : `0 4px 20px ${alpha(theme.palette.common.black, 0.25)}`,
      }}
    >
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 3, overflowWrap: 'break-word' }}>
        高级设置
      </Typography>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <FormControlLabel control={<Switch checked={lazyLoadMedia} onChange={(e) => setLazyLoadMedia(e.target.checked)} />} label="是否分次加载媒体资源" />
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
          开启后，大于 500KB 的大图片（文章封面、正文图片、主页背景、Logo 等）将在页面主要文字内容加载完成后，再按需要分批加载。这样可以加快首屏渲染速度，提升浏览体验；但图片请求会更多，可能多消耗 Worker 请求额度。媒体资源仍会通过浏览器缓存机制被缓存，重复访问时不会重复下载。
        </Typography>
        <FormControlLabel control={<Switch checked={enableLatex} onChange={(e) => setEnableLatex(e.target.checked)} />} label="是否启用 LaTeX 数学公式渲染" />
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
          启用后，文章中的 <code>$...$</code> 和 <code>$$...$$</code> 语法将被渲染为数学公式。开启会增加约 50KB 的页面加载量。如果不需要写公式，建议保持关闭。
        </Typography>
        <FormControlLabel control={<Switch checked={disableSmoothScroll} onChange={(e) => setDisableSmoothScroll(e.target.checked)} />} label="是否禁用页面平滑滚动" />
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
          关闭平滑滚动，页面将回退到浏览器原生滚动行为。当平滑滚动导致页面内部某些滚动区域无法正常使用（如目录、评论区或横向滚动容器）时，可开启此项解决。
        </Typography>
        <FormControlLabel control={<Switch checked={imageDisplayMode === 'natural'} onChange={(e) => setImageDisplayMode(e.target.checked ? 'natural' : 'fixed')} />} label="文章图片按自然比例显示（不占固定位置）" />
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
          开启后，文章正文图片按自身真实比例渲染，和原图长相一致，长条图不会被收窄或留大片空白。但图片区域高度不再固定，目录锚点定位可能不精准。关闭则每张图片占用固定区域（默认 4:3），目录定位稳定。
        </Typography>
        <FormControlLabel control={<Switch checked={enableDashboardStats} onChange={(e) => setEnableDashboardStats(e.target.checked)} />} label="后台概览页是否显示统计折线面板" />
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
          开启后，后台概览页会显示内容趋势统计与总阅读量。管理员打开概览页时才会计算，对访客无影响。
        </Typography>
      </Box>

      <Divider sx={{ my: 3 }} />
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>博文导出与备份</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        导出全部文章、标签及关联信息为 XinBlog JSON 备份文件，可用于日后恢复或迁移。
      </Typography>
      <Button variant="contained" onClick={handleExport} disabled={backupBusy}>导出博文备份</Button>

      <Divider sx={{ my: 3 }} />
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>博文导入</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        支持 Google Blogger / Blogspot 导出的 Atom 文件（.atom、.xml），包括 Google Takeout 格式，以及 XinBlog JSON 备份。导入时会尝试将正文外链图片下载到 R2，并替换为本站图片地址；下载失败的图片保留原链接。相同文章 slug 会跳过，不覆盖现有文章。
      </Typography>
      <Button variant="outlined" component="label" disabled={backupBusy}>
        选择备份文件
        <input ref={fileInputRef} hidden type="file" accept="*/*" onChange={(event) => handleImport(event.target.files?.[0])} />
      </Button>
      {backupBusy && <Box sx={{ mt: 2 }}><LinearProgress /><Typography variant="caption" color="text.secondary">{backupProgress || '处理中…'}</Typography></Box>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        导入文件仅在当前浏览器中读取，不会长期存入媒体库；导入成功后可清除本地文件选择。建议导入前先导出一份当前备份。
      </Typography>

      <FloatingSaveButton show={isDirty} saving={saving} onClick={handleSave} label="保存设置" />
    </Paper>
    </Fade>
  );
}
