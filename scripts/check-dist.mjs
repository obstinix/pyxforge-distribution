// Fails the build when a page would send a visitor to a development machine: a link or asset
// (href, src, srcset, action) or an install command's address ([data-origin], the part Cmd fills
// in) that points to localhost or 127.0.0.1. Text that only mentions localhost is allowed: the
// debugger's `target remote localhost:1234` is a real GDB command, and Cmd's own script tests for
// a local origin.
import { readdir, readFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const LOCAL = /\b(?:localhost|127\.0\.0\.1)\b/i;
const problems = [];

const walk = async (dir) => {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const u = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
    if (e.isDirectory()) await walk(u);
    else if (e.name.endsWith('.html')) await check(u);
  }
};

const check = async (file) => {
  const html = await readFile(file, 'utf8');
  const name = file.pathname.slice(dist.pathname.length);
  for (const m of html.matchAll(/\s(href|src|srcset|action)\s*=\s*("([^"]*)"|'([^']*)')/gi)) {
    const v = m[3] ?? m[4] ?? '';
    if (LOCAL.test(v)) problems.push(`${name}: ${m[1]}="${v}"`);
  }
  for (const m of html.matchAll(/<[^>]*\bdata-origin\b[^>]*>([^<]*)</g)) {
    if (LOCAL.test(m[1])) problems.push(`${name}: install command address "${m[1]}"`);
  }
};

await walk(dist);
if (problems.length) {
  console.error(`check-dist: ${problems.length} address(es) point to a development machine:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('check-dist: no link or install command points to localhost');
