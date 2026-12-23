import type { APIRoute } from 'astro';
import mark from '../assets/identity/favicon.svg?raw';
// Browsers and other tools ask for the icon at a fixed address.
export const GET: APIRoute = () => new Response(mark, { headers: { 'Content-Type': 'image/svg+xml' } });
