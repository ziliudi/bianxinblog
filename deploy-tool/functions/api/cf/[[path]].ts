type PagesContext = {
  request: Request;
  params: { path: string | string[] };
};

const ACCOUNT_ID = '[a-f0-9]{32}';
const PROJECT = '[a-z0-9][a-z0-9-]{0,57}';
const DATABASE_ID = '[a-f0-9-]{36}';

const allowedRoutes: { pattern: RegExp; methods: string[] }[] = [
  { pattern: /^user\/tokens\/verify$/, methods: ['GET'] },
  { pattern: /^accounts$/, methods: ['GET'] },
  { pattern: new RegExp(`^accounts/${ACCOUNT_ID}/pages/projects$`), methods: ['GET', 'POST'] },
  { pattern: new RegExp(`^accounts/${ACCOUNT_ID}/pages/projects/${PROJECT}$`), methods: ['PATCH'] },
  { pattern: new RegExp(`^accounts/${ACCOUNT_ID}/pages/projects/${PROJECT}/deployments$`), methods: ['POST'] },
  { pattern: new RegExp(`^accounts/${ACCOUNT_ID}/d1/database$`), methods: ['GET', 'POST'] },
  { pattern: new RegExp(`^accounts/${ACCOUNT_ID}/d1/database/${DATABASE_ID}/query$`), methods: ['POST'] },
  { pattern: new RegExp(`^accounts/${ACCOUNT_ID}/r2/buckets$`), methods: ['GET', 'POST'] },
];

export async function onRequest({ request, params }: PagesContext): Promise<Response> {
  const pathParts = Array.isArray(params.path) ? params.path : [params.path];
  const path = pathParts.join('/');
  const route = allowedRoutes.find((item) => item.pattern.test(path));

  if (!route || !route.methods.includes(request.method)) {
    return Response.json({ success: false, errors: [{ message: 'This Cloudflare API route or method is not allowed.' }] }, { status: 404 });
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ') || authorization.length < 20) {
    return Response.json({ success: false, errors: [{ message: 'Cloudflare API Token is missing.' }] }, { status: 401 });
  }

  const url = new URL(request.url);
  const upstreamUrl = new URL(`https://api.cloudflare.com/client/v4/${path}`);
  upstreamUrl.search = url.search;

  const headers = new Headers({
    Authorization: authorization,
    Accept: 'application/json',
  });
  const contentType = request.headers.get('Content-Type');
  if (contentType) headers.set('Content-Type', contentType);

  const init: RequestInit = { method: request.method, headers };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const body = await request.arrayBuffer();
    if (body.byteLength > 1024 * 1024) {
      return Response.json({ success: false, errors: [{ message: 'Request body is too large.' }] }, { status: 413 });
    }
    init.body = body;
  }

  try {
    const upstream = await fetch(new Request(upstreamUrl, init));
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set('Cache-Control', 'no-store, max-age=0');
    responseHeaders.set('Pragma', 'no-cache');
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return Response.json({ success: false, errors: [{ message: 'Unable to reach Cloudflare API.' }] }, { status: 502 });
  }
}
