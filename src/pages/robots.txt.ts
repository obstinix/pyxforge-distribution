import type { APIRoute } from 'astro';

// The sitemap line needs an absolute address, so it appears only once PUBLIC_SITE_URL is set.
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n${site ? `\nSitemap: ${new URL('/sitemap.xml', site).href}\n` : ''}`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
