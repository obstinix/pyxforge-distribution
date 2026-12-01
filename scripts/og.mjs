// Renders public/og.png (1200×630) from PyxForge's own logo paths. Run after changing the brand:
//   node scripts/og.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const logo = await readFile(new URL('../src/assets/brand/logo.svg', import.meta.url), 'utf8');
const inner = logo.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<!--[\s\S]*?-->/g, '');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="g" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#ece9e2" stroke-opacity="0.06"/></pattern>
    <radialGradient id="v" cx="0.7" cy="0.35" r="0.8"><stop offset="0" stop-color="#2a221c"/><stop offset="1" stop-color="#14120f"/></radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#v)"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <g transform="translate(80 150) scale(1.15)">${inner}</g>
  <rect x="80" y="470" width="1040" height="1" fill="#ece9e2" fill-opacity="0.2"/>
  <text x="80" y="520" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="34" font-weight="600" fill="#ece9e2">Edit, build, boot and debug, in one window.</text>
  <text x="80" y="566" font-family="Consolas, Menlo, monospace" font-size="22" fill="#969088">A native development environment for systems work · Windows · Linux</text>
</svg>`;
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(fileURLToPath(new URL('../public/og.png', import.meta.url)));
console.log('public/og.png written');
