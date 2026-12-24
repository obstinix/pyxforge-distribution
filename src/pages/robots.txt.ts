import type { APIRoute } from 'astro';
import { to } from '../lib/url';
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nAllow: /\n${site ? `Sitemap: ${new URL(to('/sitemap.xml'), site).href}\n` : ''}`);
