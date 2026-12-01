// Renders public/og.png (1200×630) from the anvil mark and the site's wordmark outlines, so it
// needs no fonts. Run after changing the brand:  node scripts/og.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const word = await readFile(new URL('../src/assets/brand/wordmark.svg', import.meta.url), 'utf8');
const [, , , w, h] = word.match(/viewBox="(\S+) (\S+) (\S+) (\S+)"/).map(Number);
const d = word.match(/ d="([^"]+)"/)[1];
const scale = 640 / w;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="minor" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#ece9e2" stroke-opacity="0.03"/></pattern>
    <pattern id="major" width="96" height="96" patternUnits="userSpaceOnUse"><path d="M96 0H0V96" fill="none" stroke="#ece9e2" stroke-opacity="0.07"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="#1c1916"/>
  <rect width="1200" height="630" fill="url(#minor)"/>
  <rect width="1200" height="630" fill="url(#major)"/>
  <g transform="translate(80 150) scale(0.62)" >
    <path fill="#ece9e2" d="M 40 118 L 98 104 L 216 104 L 216 132 L 178 132 C 164 132 154 142 154 156 L 154 166 L 188 180 L 188 204 L 68 204 L 68 180 L 102 166 L 102 156 C 102 144 94 136 82 134 C 66 131 52 126 40 118 Z"/>
    <path fill="#d2475a" d="M 134 40 L 160 66 L 134 92 L 108 66 Z"/>
    <path fill="#d9a05b" d="M 186 46 L 196 56 L 186 66 L 176 56 Z"/>
  </g>
  <g transform="translate(260 196) scale(${scale})"><path fill="#ece9e2" d="${d}"/></g>
  <rect x="80" y="400" width="1040" height="1" fill="#ece9e2" fill-opacity="0.2"/>
  <text x="80" y="452" font-family="Georgia, serif" font-size="40" font-weight="700" fill="#ece9e2">EDIT. BUILD. <tspan fill="#d2475a">BOOT.</tspan> DEBUG.</text>
  <text x="80" y="506" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="25" fill="#b9b4ac">Built with Go. Engineered for developers. One native environment.</text>
</svg>`;
void h;
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(fileURLToPath(new URL('../public/og.png', import.meta.url)));
console.log('public/og.png written');
