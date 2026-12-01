# Deployment

The site and API deploy as one Cloudflare Worker (`wrangler.jsonc`, name `pyxforge-distribution`).
No domain is configured: until one is chosen, it is served at
`https://pyxforge-distribution.<account-subdomain>.workers.dev`.

## One-time setup

1. **Cloudflare API token**: My Profile › API Tokens › Create Token › template *Edit Cloudflare
   Workers*, limited to the one account.
2. **GitHub repository secrets** (Settings › Secrets and variables › Actions):
   - `CLOUDFLARE_API_TOKEN`: the token above
   - `CLOUDFLARE_ACCOUNT_ID`: from the Cloudflare dashboard's Workers overview
3. **Environment**: create an environment named `production` (Settings › Environments); add
   required reviewers there if deploys should wait for approval.
4. **Optional Worker secret** for GitHub's higher rate limit:
   `npx wrangler secret put GITHUB_TOKEN` with a fine-grained token that has *no* permissions
   (public data only).

Without the secrets, CI still tests and builds everything and skips the deploy with a notice.

## What deploys when

| Trigger | Workflow | Deploys |
|---|---|---|
| Push to `main` | `ci.yml` | after tests, the type check, the build and both install-script jobs pass |
| New or changed release data | `releases.yml` (every 3 h, by hand, or `repository_dispatch`) | after committing `releases.json` and re-running tests and the build |

Manual: `npm run deploy` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment.

### Instant updates on release (optional)

PyxForge's release workflow can notify this repository so a new release appears within minutes
instead of at the next 3-hour run. That needs a change in the PyxForge repository, so it is not done
here. In PyxForge, after the release is published, add a step using a fine-grained token with
*Contents: read and write* on `obstinix/pyxforge-distribution` only (stored as a secret there):

```yaml
- run: gh api repos/obstinix/pyxforge-distribution/dispatches -f event_type=pyxforge-release
  env:
    GH_TOKEN: ${{ secrets.DISTRIBUTION_DISPATCH_TOKEN }}
```

## When a domain is chosen

1. Add the zone to Cloudflare (or use an existing one).
2. In `wrangler.jsonc`, add `"routes": [{ "pattern": "<domain>", "custom_domain": true }]`;
   Cloudflare creates the DNS record and certificate.
3. Set the repository variable `PUBLIC_SITE_URL=https://<domain>` (Settings › Variables). Builds then
   emit canonical links, absolute Open Graph URLs, `robots.txt`'s sitemap line and a filled
   `sitemap.xml`; install commands show the domain even without JavaScript.
4. Optionally set `workers_dev: false` so only the domain serves the site.

Nothing else refers to a hostname: links, the API and the scripts' URLs are relative or derived.
