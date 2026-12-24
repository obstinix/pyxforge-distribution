// Gives every heading its address in the finished file, for the Binary design (src/ui/bytes.ts shows the
// file). Then writes dist/_headers: security headers for every page, a Content-Security-
// Policy that allows exactly the inline scripts Astro emitted (by their SHA-256), and caching.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const dist = new URL('../dist/', import.meta.url);
const hashes = new Set();
for (const f of (await readdir(dist, { recursive: true })).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.html'))) {
  let html = await readFile(new URL(f, dist), 'utf8');
  // All addresses have the same width, so writing them in moves nothing.
  html = html.replace(/<h2(?=[\s>])/g, '<h2 data-addr="00000"');
  let out = '';
  let bytes = 0;
  for (const part of html.split(/(?=<h2 data-addr=)/)) {
    const p = part.replace(/^<h2 data-addr="00000"/, () => `<h2 data-addr="${bytes.toString(16).padStart(5, '0')}"`);
    out += p;
    bytes += Buffer.byteLength(p);
  }
  await writeFile(new URL(f, dist), (html = out));
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/(?:ld\+)?json")[^>]*>([\s\S]*?)<\/script>/g)) {
    hashes.add(`'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
  }
}

const csp = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].sort().join(' ')}`,
  "style-src 'self' 'unsafe-inline'", // style attributes carry layout variables
  "img-src 'self' data:",
  "font-src 'self' data:", // Vite inlines the smallest font subsets
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const headers = `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/install.ps1
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=300

/install.sh
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=300
`;
await writeFile(new URL('_headers', dist), headers);
console.log(`postbuild: _headers written, ${hashes.size} inline script hash(es) in the CSP`);
