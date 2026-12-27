import { renderHostelHtml } from '../lib/hostel-html.mjs';

/* global Netlify */
// Runs on Netlify for /hostel/<slug>. If anything goes wrong the normal app is
// served and loads the hostel itself, so this can only improve the page.
export default async (request, context) => {
  const response = await context.next();
  const api = Netlify.env.get('VITE_API_BASE_URL')?.replace(/\/+$/, '');
  const slug = new URL(request.url).pathname.split('/')[2];
  if (!api || !slug || !(response.headers.get('content-type') ?? '').includes('text/html')) return response;

  let found;
  try {
    found = await fetch(`${api}/public/hostels/${encodeURIComponent(decodeURIComponent(slug))}`, { signal: AbortSignal.timeout(4000) });
  } catch {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  // A real 404 keeps search engines from indexing pages that were taken down.
  if (found.status === 404) return new Response(response.body, { status: 404, headers });
  const hostel = found.ok ? (await found.json().catch(() => null))?.data : null;
  if (!hostel) return response;
  const pageUrl = `${new URL(request.url).origin}/hostel/${hostel.slug}`;
  return new Response(renderHostelHtml(await response.text(), hostel, pageUrl, api), { status: 200, headers });
};

export const config = { path: '/hostel/*' };
