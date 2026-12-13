import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function resolveSiteUrl() {
  const explicit = process.env.VITE_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return `https://${vercelProd.replace(/\/+$/, '')}`;
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl.replace(/\/+$/, '')}`;
  return '';
}

function seoMetaPlugin() {
  const siteUrl = resolveSiteUrl();
  return {
    name: 'clearscope-seo-meta',
    enforce: 'pre',
    transformIndexHtml(html) {
      let out = html.replace(/__SITE_URL__/g, siteUrl);
      if (!siteUrl) {
        out = out
          .replace(/^\s*<link rel="canonical" href="\/"\s*\/>\r?\n/m, '')
          .replace(/^\s*<meta property="og:url" content="\/"\s*\/>\r?\n/m, '')
          .replace(/^\s*<meta property="og:image:secure_url" content="\/og-image\.png"\s*\/>\r?\n/m, '');
      }
      return out;
    },
  };
}

// In dev, /api and /auth/callback are proxied to the Express backend so no CORS setup is needed.
export default defineConfig({
  plugins: [react(), seoMetaPlugin()],
  test: { include: ['src/**/*.test.jsx'] },
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
      '/auth/callback': 'http://localhost:8080',
    },
  },
});
