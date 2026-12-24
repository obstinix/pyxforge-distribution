# Security

Report vulnerabilities privately, as PyxForge's
[security policy](https://github.com/obstinix/PyxForge/blob/main/SECURITY.md) explains.

## Install scripts

| Threat | Mitigation |
|---|---|
| A tampered or corrupted download | SHA-256 of every file checked against the release's `SHA256SUMS*.txt` before anything runs; a mismatch deletes the file. On Windows the list must also agree with GitHub's own asset digest |
| A compromised website serving other binaries | The scripts never take file URLs or checksums from this site: they ask `api.github.com` directly. On Windows every file URL must start with `https://github.com/obstinix/PyxForge/releases/download/` |
| Accidental downgrade or channel mix-up | Channels are filtered exactly; older or dev-to-release changes need `-Force`/`--force` |
| Privilege | Windows installs per-user (`/CURRENTUSER`), never elevates, and refuses to touch an all-users install. Linux installs under `~/.local` unless `--deb` is chosen, which uses `sudo apt-get` visibly |
| Archive path traversal (Linux) | The tarball is listed first and rejected if it holds absolute paths or `..`; extracted with `--no-same-owner` into a fresh staging folder |
| Partial installs | Portable copies are unpacked to staging and swapped in only when complete; the old copy is restored if the move fails |
| Side effects | No PATH, profile, service, scheduled-task or registry edits beyond the installer's own uninstall entry |

Known limit: PyxForge's programs are not code-signed yet (PyxForge issue #33). The SHA-256 check
and, for releases with an SBOM, `gh attestation verify` are what vouch for them.

## Website and API

- Strict Content-Security-Policy generated at build (`scripts/postbuild.mjs`): scripts only from
  the site and the exact inline scripts by SHA-256; no third-party origins at all; fonts self-hosted;
  `frame-ancestors 'none'`. Plus `nosniff`, a strict referrer policy, a restrictive
  Permissions-Policy, COOP and HSTS (`_headers`).
- Release notes are rendered at build time with raw HTML escaped, images dropped, and only
  `http(s)`, `mailto`, `#` and `/` links kept.
- What a visitor writes on the desk of the home page never becomes part of the page or of its code: it is
  assembled to bytes, and an emulator that knows only its own megabyte runs them. Its files are in memory and
  gone with the page. Nothing is sent anywhere.
- The API is read-only (`GET`, `HEAD`, `OPTIONS`); every parameter is validated against an allow-list
  or a pattern; errors never echo internals.
- Download links in data are kept only when they point at PyxForge's own release files.
- Secrets: an optional `GITHUB_TOKEN` Worker secret (no permissions needed) and the Cloudflare deploy
  credentials as GitHub secrets. Nothing secret is in the repository.
- Workflows: actions pinned by commit SHA; `contents: read` by default, `contents: write` only for
  the job that commits release data; deploys gated by the `production` environment.
- Dependencies: `npm audit` runs in CI (`--omit=dev`, moderate and above fails). `ws` is overridden
  to 8.23.0 to close a high-severity advisory in wrangler's local dev server.
