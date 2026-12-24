// @ts-check
import { defineConfig } from 'astro/config';

// The site's public address. Canonical links, the sitemap and the picture for shared links need it; every
// other address is relative, so the site works on any host. PUBLIC_SITE_URL replaces it (README.md, Deployment).
const site = process.env.PUBLIC_SITE_URL || 'https://pyxforge.obstinix.workers.dev';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
});
