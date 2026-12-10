import { createServer, defineConfig, loadEnv } from 'vite';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import react from '@vitejs/plugin-react';
import { validateViteEnvCredentials } from './src/lib/credentialGuard.js';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  validateViteEnvCredentials(fileEnv);
  validateViteEnvCredentials(process.env);

  return {
    plugins: [
      react(),
      {
        name: 'prerender-campaign',
        apply: 'build',
        async transformIndexHtml(html, { bundle }) {
          // The storefront stylesheet is under 8 KiB gzipped. Delivering it with
          // the campaign avoids a blocking round trip before the first paint.
          const styledHtml = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*>/g, (link) => {
            const path = link.match(/href="\/([^"]+)"/)?.[1];
            const stylesheet = bundle?.[path];
            return stylesheet?.type === 'asset' ? `<style>${stylesheet.source}</style>` : link;
          });
          // Render only public campaign content. Catalog and cart stay client-side.
          const renderer = await createServer({
            configFile: false,
            envFile: false,
            appType: 'custom',
            optimizeDeps: { noDiscovery: true },
            server: { middlewareMode: true, hmr: false, watch: null },
          });
          try {
            const { default: Shell } = await renderer.ssrLoadModule('/src/components/StorefrontShell.jsx');
            const prioritizedHtml = styledHtml.replaceAll('rel="modulepreload"', 'rel="modulepreload" fetchpriority="low"');
            return prioritizedHtml.replace('<div id="root"></div>', () =>
              `<div id="root">${renderToString(createElement(Shell))}</div>`
            );
          } finally {
            await renderer.close();
          }
        },
      },
    ],
    server: {
      port: 3000,
      host: true,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('react-dom') || id.includes('node_modules/react/') || id.includes('node_modules\\react\\') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils')) {
              return 'vendor-motion';
            }
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            return undefined;
          },
        },
      },
    },
  };
});
