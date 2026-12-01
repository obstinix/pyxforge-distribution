// @ts-check
import { defineConfig } from 'astro/config';

// The site's public address is not decided yet. Set PUBLIC_SITE_URL (for example
// https://example.dev) at build time to get canonical links, an absolute sitemap and Open Graph
// URLs; without it every link stays relative and the site works on any host.
const site = process.env.PUBLIC_SITE_URL || undefined;

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
});
