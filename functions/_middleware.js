// Pages Functions middleware: Markdown content negotiation for the home page,
// RFC 8288 Link / Content-Signal discovery headers, and Markdown 404 bodies.

const MARKDOWN_TYPE = 'text/markdown';
const HOME_LINK_HEADER =
  '</index.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="service-doc", </.well-known/api-catalog>; rel="api-catalog", </.well-known/ai-catalog.json>; rel="ai-catalog"';
const CONTENT_SIGNAL_HEADER = 'ai-train=yes, search=yes, ai-input=yes';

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

function appendVary(headers, value) {
  const existing = headers.get('Vary');
  if (!existing) {
    headers.set('Vary', value);
    return;
  }
  const parts = existing.split(',').map((part) => part.trim().toLowerCase());
  if (!parts.includes(value.toLowerCase())) {
    headers.set('Vary', `${existing}, ${value}`);
  }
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
      const headers = new Headers({
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
        Link: HOME_LINK_HEADER,
        'Content-Signal': CONTENT_SIGNAL_HEADER,
      });
      return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
    }
  }

  const response = await next();

  if (response.status === 404) {
    if (markdown) {
      if (response.body) await response.body.cancel().catch(() => {});
      const body = (await assetText(env, url, '/404.md')) ?? FALLBACK_404;
      const headers = new Headers({
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
        'Content-Signal': CONTENT_SIGNAL_HEADER,
      });
      return new Response(request.method === 'HEAD' ? null : body, { status: 404, headers });
    }
    const headers = new Headers(response.headers);
    appendVary(headers, 'Accept');
    headers.set('Content-Signal', CONTENT_SIGNAL_HEADER);
    if (request.method === 'HEAD' && response.body) await response.body.cancel().catch(() => {});
    return new Response(request.method === 'HEAD' ? null : response.body, { status: 404, headers });
  }

  if (isHome) {
    const headers = new Headers(response.headers);
    appendVary(headers, 'Accept');
    headers.set('Link', HOME_LINK_HEADER);
    headers.set('Content-Signal', CONTENT_SIGNAL_HEADER);
    if (request.method === 'HEAD' && response.body) await response.body.cancel().catch(() => {});
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers });
  }

  if ((response.headers.get('Content-Type') || '').includes('text/html')) {
    const headers = new Headers(response.headers);
    headers.set('Content-Signal', CONTENT_SIGNAL_HEADER);
    const nullBody = request.method === 'HEAD' || response.status === 204 || response.status === 304;
    if (nullBody && response.body) await response.body.cancel().catch(() => {});
    return new Response(nullBody ? null : response.body, { status: response.status, headers });
  }

  return response;
}
