// Fails the build when a page would send a visitor to a development machine: a link or asset
// (href, src, srcset, action) that points to localhost or 127.0.0.1. Text that only mentions
// localhost is allowed: the debugger's `target remote localhost:1234` is a real GDB command.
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
};

await walk(dist);
if (problems.length) {
  console.error(`check-dist: ${problems.length} address(es) point to a development machine:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('check-dist: no link points to localhost');
