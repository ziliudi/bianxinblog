import { useEffect, useState } from 'react';
import { Alert, Button, Snackbar } from '@mui/material';
import { useAuthStore } from '@/stores/authStore';

type InstalledVersion = { version?: string; commit?: string };
type GitHubRelease = { tag_name: string; name?: string; body?: string; html_url: string; assets?: { name: string }[] };

const RELEASES_API = 'https://api.github.com/repos/ziliudi/bianxinblog/releases?per_page=5';
const DEPLOY_TOOL = 'https://bianxindeploy.pages.dev/';

function getReleaseCommit(body = ''): string {
  return body.match(/Commit:\s*([a-f0-9]{40})/i)?.[1] || '';
}

function getDeployUrl(): string {
  const params = new URLSearchParams({ mode: 'update' });
  const host = window.location.hostname;
  if (host.endsWith('.pages.dev')) {
    const project = host.slice(0, -'.pages.dev'.length);
    if (/^[a-z0-9][a-z0-9-]{0,57}$/.test(project)) params.set('project', project);
  }
  return `${DEPLOY_TOOL}?${params.toString()}`;
}

export function BlogUpdateNotice() {
  const role = useAuthStore((state) => state.user?.role);
  const [release, setRelease] = useState<GitHubRelease | null>(null);
  const [dismissedTag, setDismissedTag] = useState<string | null>(null);

  useEffect(() => {
    if (role !== 'admin' && role !== 'super_admin') return;
    let cancelled = false;

    const check = async () => {
      try {
        const [installedResponse, releasesResponse] = await Promise.all([
          fetch('/version.json?check=' + Date.now(), { cache: 'no-store' }),
          fetch(RELEASES_API, {
            cache: 'no-store',
            headers: { Accept: 'application/vnd.github+json' },
          }),
        ]);
        if (!releasesResponse.ok) return;
        const releases = (await releasesResponse.json()) as GitHubRelease[];
        const latest = releases.find((item) => item.assets?.some((asset) => asset.name === 'bianxinblog-pages.zip'));
        if (!latest) return;

        let installed: InstalledVersion = {};
        if (installedResponse.ok) installed = (await installedResponse.json()) as InstalledVersion;
        const latestCommit = getReleaseCommit(latest.body);
        if (!cancelled && latestCommit && latestCommit !== installed.commit) {
          setRelease(latest);
        }
      } catch {
        // 网络不可用时不打扰管理员；下次打开后台时会再次检查。
      }
    };

    void check();
    const interval = window.setInterval(() => { void check(); }, 60 * 60 * 1000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [role]);

  if ((role !== 'admin' && role !== 'super_admin') || !release || dismissedTag === release.tag_name) return null;

  const versionLabel = release.name || release.tag_name;
  return (
    <Snackbar open anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
      <Alert
        severity="info"
        variant="filled"
        onClose={() => setDismissedTag(release.tag_name)}
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => window.open(getDeployUrl(), '_blank', 'noopener,noreferrer')}
          >
            前往更新
          </Button>
        }
        sx={{ alignItems: 'center', maxWidth: 'min(720px, calc(100vw - 32px))' }}
      >
        BianXinBlog 有新版本：{versionLabel}。是否更新由你决定，点击“前往更新”后才会开始部署。
      </Alert>
    </Snackbar>
  );
}
