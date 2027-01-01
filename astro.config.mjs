import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import katex from 'katex';

const satteriKatexPlugin = {
  name: 'satteri-katex',
  math(node, ctx) {
    if (!ctx.data.astro?.frontmatter?.math) {
      return {
        type: 'paragraph',
        children: [{ type: 'text', value: `$$\n${node.value}\n$$` }],
      };
    }
    return {
      type: 'html',
      value: katex.renderToString(node.value, { displayMode: true, throwOnError: false }),
    };
  },
  inlineMath(node, ctx) {
    if (!ctx.data.astro?.frontmatter?.math) {
      return { type: 'text', value: `$${node.value}$` };
    }
    return {
      type: 'html',
      value: katex.renderToString(node.value, { displayMode: false, throwOnError: false }),
    };
  },
};

// https://astro.build/config
export default defineConfig({
  site: 'https://blog.950922.xyz',
  base: '/',
  trailingSlash: 'always',
  integrations: [sitemap()],
  build: {
    format: 'directory',
  },
  markdown: {
    processor: satteri({
      features: { math: true },
      mdastPlugins: [satteriKatexPlugin],
    }),
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: true,
    },
  },
});
