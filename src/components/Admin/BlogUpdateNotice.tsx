import { useEffect, useState } from 'react';
import { Alert, Button, Snackbar } from '@mui/material';
import { useAuthStore } from '@/stores/authStore';

type InstalledVersion = { version?: string; commit?: string };
type GitHubRelease = { tag_name: string; name?: string; body?: string; html_url: string; assets?: { name: string }[] };
type UpdateApiResponse = { code?: number; data?: { release?: GitHubRelease } };

const UPDATE_API = '/api/updates/latest';
const DEPLOY_TOOL = 'https://bianxindeploy.pages.dev/';
const CHECK_INTERVAL = 5 * 60 * 1000;
const SUCCESS_COOLDOWN = 30 * 60 * 1000;
const FAILURE_COOLDOWN = 5 * 60 * 1000;
const LAST_CHECK_KEY = 'bianxinblog:update-check:last-at:v1';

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

function readLastCheck(): number {
  try {
    const value = Number(window.localStorage.getItem(LAST_CHECK_KEY));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function writeLastCheck(value: number): void {
  try {
    window.localStorage.setItem(LAST_CHECK_KEY, String(value));
  } catch {
    // 隐私模式或禁用存储时，仍可依赖 Worker 的边缘缓存。
  }
}

export function BlogUpdateNotice() {
  const role = useAuthStore((state) => state.user?.role);
  const [release, setRelease] = useState<GitHubRelease | null>(null);
  const [dismissedTag, setDismissedTag] = useState<string | null>(null);

  useEffect(() => {
    if (role !== 'admin' && role !== 'super_admin') return;
    let cancelled = false;
    let checking = false;

    const check = async () => {
      if (checking || Date.now() - readLastCheck() < SUCCESS_COOLDOWN) return;
      checking = true;
      // 先写入时间戳，避免多个后台标签页同时发起检查。
      writeLastCheck(Date.now());

      try {
        const [installedResponse, updateResponse] = await Promise.all([
          fetch('/version.json', { cache: 'no-store' }),
          fetch(UPDATE_API, {
            cache: 'no-store',
            headers: { Accept: 'application/json' },
          }),
        ]);

        if (!updateResponse.ok) {
          writeLastCheck(Date.now() - SUCCESS_COOLDOWN + FAILURE_COOLDOWN);
          return;
        }

        const payload = (await updateResponse.json()) as UpdateApiResponse;
        const latest = payload.data?.release;
        if (!latest) return;

        let installed: InstalledVersion = {};
        if (installedResponse.ok) {
          installed = (await installedResponse.json()) as InstalledVersion;
        }

        const latestCommit = getReleaseCommit(latest.body);
        if (!cancelled && latestCommit) {
          setRelease(latestCommit !== installed.commit ? latest : null);
        }
      } catch {
        // 网络异常时缩短冷却时间，稍后重试；不会每次打开后台都立即请求 GitHub。
        writeLastCheck(Date.now() - SUCCESS_COOLDOWN + FAILURE_COOLDOWN);
      } finally {
        checking = false;
      }
    };

    void check();
    const interval = window.setInterval(() => { void check(); }, CHECK_INTERVAL);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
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
