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
  <rect width="1200" height="630" fill="#101214"/>
  <g transform="translate(80 150) scale(0.62)" >
    <path fill="#eceef0" d="M 40 118 L 98 104 L 216 104 L 216 132 L 178 132 C 164 132 154 142 154 156 L 154 166 L 188 180 L 188 204 L 68 204 L 68 180 L 102 166 L 102 156 C 102 144 94 136 82 134 C 66 131 52 126 40 118 Z"/>
    <path fill="#e2333f" d="M 134 40 L 160 66 L 134 92 L 108 66 Z"/>
    <path fill="#eaa547" d="M 186 46 L 196 56 L 186 66 L 176 56 Z"/>
  </g>
  <g transform="translate(260 196) scale(${scale})"><path fill="#eceef0" d="${d}"/></g>
  <rect x="80" y="400" width="1040" height="1" fill="#eceef0" fill-opacity="0.16"/>
  <text x="80" y="462" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="46" font-weight="600" letter-spacing="-1.2" fill="#eceef0">Edit, build, boot and debug in one native program.</text>
  <text x="80" y="506" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="25" fill="#b3b8be">A development environment written in Go. No Electron, no account, no telemetry.</text>
</svg>`;
void h;
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(fileURLToPath(new URL('../public/og.png', import.meta.url)));
console.log('public/og.png written');
