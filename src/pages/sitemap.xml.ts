import type { APIRoute } from 'astro';
import { docs } from '../lib/docs';
import { to } from '../lib/url';
// A sitemap needs whole addresses; the site's own is in astro.config.mjs.
export const GET: APIRoute = ({ site }) => {
  const paths = ['/', '/tour', '/explore', '/download', '/releases', '/credits', '/docs', ...docs.map((d) => d.path)];
  const urls = site ? paths.map((p) => `  <url><loc>${new URL(to(p), site).href}</loc></url>`).join('\n') : '';
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
