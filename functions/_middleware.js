// Pages Functions middleware: Markdown content negotiation for the home page
// and Markdown error bodies for 404s. Static assets are served by next().

const MARKDOWN_TYPE = 'text/markdown';

function explicitQuality(accept, type) {
  let quality = -1;
  for (const part of String(accept).split(',')) {
    const [media, ...params] = part.trim().toLowerCase().split(';');
    if (media !== type) continue;
    const q = params.map((param) => param.trim()).find((param) => param.startsWith('q='));
    const value = q ? Number.parseFloat(q.slice(2)) : 1;
    if (Number.isFinite(value)) quality = Math.max(quality, value);
  }
  return quality;
}

// Markdown only when the client explicitly asks for it and does not rank HTML higher.
// A bare `*/*` (curl, many SDKs) keeps the HTML behavior.
export function prefersMarkdown(accept) {
  const markdown = explicitQuality(accept, MARKDOWN_TYPE);
  if (markdown <= 0) return false;
  const html = explicitQuality(accept, 'text/html');
  return html < 0 || markdown >= html;
}

async function assetText(env, url, pathname) {
  try {
    const response = await env.ASSETS.fetch(new Request(new URL(pathname, url).toString()));
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

const FALLBACK_404 =
  'Not found: no page exists at this path. See https://awesome-blood.pages.dev/sitemap.xml for every published page, or https://awesome-blood.pages.dev/llms.txt for an agent-readable index.';

export async function onRequest(context) {
  const { request, next, env } = context;
  const url = new URL(request.url);
  const accept = request.headers.get('Accept') || '';
  const markdown = prefersMarkdown(accept);
  const isHome = url.pathname === '/' || url.pathname === '/index.html';
  const isRead = request.method === 'GET' || request.method === 'HEAD';

  if (!isRead) return next();

  if (isHome && markdown) {
    const body = await assetText(env, url, '/index.md');
    if (body !== null) {
      return new Response(request.method === 'HEAD' ? null : body, {
        status: 200,
        headers: { 'Content-Type': 'text/markdown; charset=utf-8', Vary: 'Accept' },
      });
    }
  }

  const response = await next();
  const headers = new Headers(response.headers);

  if (response.status === 404) {
    headers.set('Vary', 'Accept');
    if (markdown) {
      const body = (await assetText(env, url, '/404.md')) ?? FALLBACK_404;
      headers.set('Content-Type', 'text/markdown; charset=utf-8');
      return new Response(request.method === 'HEAD' ? null : body, { status: 404, headers });
    }
    return new Response(request.method === 'HEAD' ? null : response.body, { status: 404, headers });
  }

  if (isHome) {
    headers.set('Vary', 'Accept');
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers });
  }

  return response;
}
