// @ts-check
import { defineConfig } from 'astro/config';

// What is to go online is built with PUBLIC_SITE_URL, the site's public address (README.md, Deployment):
// it gives canonical links, the sitemap and absolute Open Graph URLs. Without it every link stays
// relative and the site works on any host.
const site = process.env.PUBLIC_SITE_URL || undefined;

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
});
