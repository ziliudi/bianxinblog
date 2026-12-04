import { useEffect, useState } from 'react';
import { Box, Typography, Container, alpha, Fade, Divider } from '@mui/material';
import { Link } from 'react-router-dom';
import { useSiteStore } from '@/stores/siteStore';
import { resolveSpacingConfig } from '@/utils/spacingConfig';
import { fetchAllPosts, fetchTags } from '@/api/posts';
import { TagChip } from '@/components/Common/TagChip';
import { SITE_NAME, SITE_HOMEPAGE_URL } from '@/config';

export function Footer() {
  const { config } = useSiteStore();
  const spacing = resolveSpacingConfig(config.spacing);
  const [firstPostDate, setFirstPostDate] = useState<Date | null>(null);
  const [popularTags, setPopularTags] = useState<import('@/types').Tag[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    fetchTags().then((items) => { if (active) setPopularTags(items.slice(0, 5)); }).catch(() => {});
    fetchAllPosts()
      .then((posts) => {
        if (!active || posts.length === 0) return;
        const timestamps = posts
          .map((post) => new Date(post.createdAt).getTime())
          .filter((time) => Number.isFinite(time));
        if (timestamps.length > 0) setFirstPostDate(new Date(Math.min(...timestamps)));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const currentYear = new Date(now).getFullYear();
  const startYear = firstPostDate?.getFullYear() ?? currentYear;
  const yearText = startYear === currentYear ? String(currentYear) : `${startYear}-${currentYear}`;
  const elapsedSeconds = firstPostDate
    ? Math.max(0, Math.floor((now - firstPostDate.getTime()) / 1000))
    : 0;
  const days = Math.floor(elapsedSeconds / 86400);
  const hours = Math.floor((elapsedSeconds % 86400) / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;
  const blogName = config.footerBlogName || '老土日记';
  const blogUrl = config.footerBlogUrl || (typeof window !== 'undefined' ? window.location.origin : '/');

  return (
    <Fade in timeout={400}>
      <Box
        component="footer"
        sx={{
          py: { xs: `${spacing.footerPaddingY.mobile}px`, md: `${spacing.footerPaddingY.desktop}px` },
          mt: 'auto',
          borderTop: '1px solid',
          borderColor: 'divider',
          backgroundColor: (theme) =>
            theme.palette.mode === 'light'
              ? alpha(theme.palette.primary.main, 0.02)
              : alpha(theme.palette.common.black, 0.2),
        }}
      >
        <Container maxWidth="lg">
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            textAlign: 'center',
          }}
        >
          {popularTags.length > 0 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 1, maxWidth: '100%' }}>
              {popularTags.map((tag) => <TagChip key={tag.id} tag={tag} size="small" />)}
            </Box>
          )}
          {config.footerText ? (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word', maxWidth: '100%' }}>
              {config.footerText}
            </Typography>
          ) : null}
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word', maxWidth: '100%' }}>
            Copyright © {yearText}{' '}
            <Box
              component="a"
              href={blogUrl}
              sx={{
                color: (theme) => alpha(theme.palette.primary.main, 0.8),
                textDecoration: 'none',
                '&:hover': { color: (theme) => theme.palette.primary.main },
              }}
            >
              {blogName}
            </Box>
            版权所有。由
            <Box
              component="a"
              href={SITE_HOMEPAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                color: (theme) => alpha(theme.palette.primary.main, 0.8),
                textDecoration: 'none',
                fontStyle: 'italic',
                '&:hover': { color: (theme) => theme.palette.primary.main },
              }}
            >
              {SITE_NAME}
            </Box>
            技术驱动
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'break-word', maxWidth: '100%' }}>
            本站已苟延残喘：{days}天 {hours}小时 {minutes}分钟 {seconds}秒
          </Typography>
          <Divider sx={{ width: '100%', my: 1, opacity: 0.5 }} />
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: { xs: `${spacing.footerLinkGap.mobile}px`, md: `${spacing.footerLinkGap.desktop}px` },
              flexWrap: 'wrap',
            }}
          >
            <Typography
              component={Link}
              to="/agreement"
              variant="caption"
              sx={{
                color: (theme) => alpha(theme.palette.primary.main, 0.7),
                textDecoration: 'none',
                transition: 'color 0.2s ease',
                '&:hover': {
                  color: (theme) => theme.palette.primary.main,
                  textDecoration: 'underline',
                },
              }}
            >
              用户协议
            </Typography>
            <Typography
              component={Link}
              to="/privacy"
              variant="caption"
              sx={{
                color: (theme) => alpha(theme.palette.primary.main, 0.7),
                textDecoration: 'none',
                transition: 'color 0.2s ease',
                '&:hover': {
                  color: (theme) => theme.palette.primary.main,
                  textDecoration: 'underline',
                },
              }}
            >
              隐私政策
            </Typography>
          </Box>
        </Box>
      </Container>
    </Box>
    </Fade>
  );
}
