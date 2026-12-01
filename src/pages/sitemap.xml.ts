import type { APIRoute } from 'astro';
import { NAV } from '../lib/site';

// Sitemaps need absolute URLs: without PUBLIC_SITE_URL the list is empty (and robots.txt does
// not point at it). Set the address once the domain is chosen.
export const GET: APIRoute = ({ site }) => {
  const paths = ['/', ...NAV.map((n) => n.href)];
  const urls = site ? paths.map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join('\n') : '  <!-- PUBLIC_SITE_URL is not set: no absolute addresses to list -->';
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
