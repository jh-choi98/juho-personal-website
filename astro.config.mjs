import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypeExternalLinks from 'rehype-external-links';
import rehypeSanitize from 'rehype-sanitize';
import { site as siteConfig } from './src/config/site.ts';

export default defineConfig({
  site: siteConfig.siteUrl,
  output: 'static',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
    // Prebundle the markdown pipeline deps used by the content loader.
    // Without this, vite's dep-scan races on first dev startup after install.
    optimizeDeps: {
      include: [
        'unified',
        'remark-parse',
        'remark-rehype',
        'remark-gfm',
        'rehype-slug',
        'rehype-autolink-headings',
        'rehype-external-links',
        'rehype-sanitize',
        'rehype-stringify',
      ],
    },
  },
  markdown: {
    shikiConfig: {
      theme: 'github-light',
    },
    remarkPlugins: [remarkGfm],
    rehypePlugins: [
      rehypeSlug,
      [rehypeAutolinkHeadings, { behavior: 'wrap' }],
      [rehypeExternalLinks, { target: '_blank', rel: ['noopener', 'noreferrer'] }],
      rehypeSanitize,
    ],
  },
});
