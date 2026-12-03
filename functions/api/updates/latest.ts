const CACHE_TTL_SECONDS = 600;

export const onRequestGet = async ({ request }: { request: Request }) => {
  const url = new URL(request.url);
  const cacheUrl = new URL('/__edge_cache/github-releases/bianxinblog', url.origin);
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
  const edgeCache = (globalThis as typeof globalThis & { caches: CacheStorage & { default: Cache } }).caches.default;

  const cached = await edgeCache.match(cacheKey);
  if (cached) {
    return new Response(cached.body, {
      status: cached.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'X-Update-Cache': 'HIT',
      },
    });
  }

  try {
    const githubResponse = await fetch('https://api.github.com/repos/ziliudi/bianxinblog/releases?per_page=10', {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'BianXinBlog-Update-Checker',
      },
    });

    if (!githubResponse.ok) {
      const detail = await githubResponse.text();
      return Response.json({
        error: githubResponse.status === 403
          ? 'GitHub 暂时限制了 Release 查询，请稍后重试。'
          : 'GitHub Release 查询失败。',
        status: githubResponse.status,
        detail: detail.slice(0, 500),
      }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }

    const releases = await githubResponse.json() as Array<{
      tag_name: string;
      name?: string;
      body?: string;
      html_url: string;
      assets?: Array<{ name: string; browser_download_url: string }>;
      published_at?: string;
    }>;
    const release = releases.find(item => item.assets?.some(asset => asset.name === 'bianxinblog-pages.zip'));
    if (!release) {
      return Response.json({ error: '官方仓库尚未发布可部署的 bianxinblog-pages.zip。' }, {
        status: 404, headers: { 'Cache-Control': 'no-store' },
      });
    }

    const payload = Response.json({ release }, {
      headers: { 'Cache-Control': `public, max-age=0, s-maxage=${CACHE_TTL_SECONDS}, stale-while-revalidate=3600` },
    });
    await edgeCache.put(cacheKey, payload.clone());
    return new Response(payload.body, {
      status: 200,
      headers: { ...Object.fromEntries(payload.headers), 'X-Update-Cache': 'MISS' },
    });
  } catch (error) {
    return Response.json({
      error: '查询 GitHub Release 时发生网络错误。',
      detail: error instanceof Error ? error.message : String(error),
    }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
};
