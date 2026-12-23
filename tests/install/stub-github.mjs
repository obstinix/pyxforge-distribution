// A local stand-in for api.github.com, for testing the install scripts against releases that do
// not exist (any more, or yet). Point PYXFORGE_GITHUB_API at http://127.0.0.1:<port>/<scenario>.
//
//   node tests/install/stub-github.mjs <port> [folder with Linux files]
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, join } from 'node:path';

const [port = '8799', files = ''] = process.argv.slice(2);
const read = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
const beta = () => read('github-release-v3.1.0-beta.3.json');
const change = (r, edit) => (edit(r), [r]);
const exe = (r) => r.assets.find((a) => a.name.endsWith('.exe'));

const scenarios = {
  // The releases before 3.1.0-beta.3, whose files carry their version.
  old: () => read('github-releases.json'),
  // A version without a pre-release suffix, named as docs/INSTALL.md in the application says.
  stable: () =>
    change(beta(), (r) => {
      r.tag_name = 'v3.1.0';
      for (const a of r.assets) a.name = a.name.replace('-Beta-', '-');
    }),
  // GitHub's digest and SHA256SUMS.txt disagree.
  tampered: () => change(beta(), (r) => (exe(r).digest = `sha256:${'e'.repeat(64)}`)),
  // The download does not come from PyxForge's releases.
  elsewhere: () => change(beta(), (r) => (exe(r).browser_download_url = 'https://example.com/PyxForge-Beta-Windows-x64.exe')),
  nosums: () => change(beta(), (r) => (r.assets = r.assets.filter((a) => a.name !== 'SHA256SUMS.txt'))),
  // A release with a Linux package, which does not exist yet.
  linux: () => change(beta(), (r) => r.assets.push({ name: `PyxForge-Portable-${r.tag_name.slice(1)}-linux-x64.tar.gz` })),
};

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://stub');
  const [, scenario, ...rest] = pathname.split('/');
  const file = join(files, basename(pathname));
  if (scenario === 'dl' && files && existsSync(file)) return res.end(readFileSync(file));
  if (scenarios[scenario] && rest.join('/') === 'repos/obstinix/PyxForge/releases') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify(scenarios[scenario](), null, 2));
  }
  res.statusCode = 404;
  res.end('{}');
}).listen(Number(port), '127.0.0.1', () => console.log(`stub GitHub on ${port}`));
