import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';

const deployTarget =
  process.env.DEPLOY_TARGET ||
  (process.env.CF_PAGES === '1' || process.env.WORKERS_CI === '1'
    ? 'cloudflare'
    : process.env.VERCEL === '1'
      ? 'vercel'
      : 'node');

async function resolveAdapter() {
  if (deployTarget === 'cloudflare') {
    const { default: cloudflare } = await import('@astrojs/cloudflare');
    return cloudflare({
      imageService: 'passthrough',
    });
  }
  if (deployTarget === 'vercel') {
    const { default: vercel } = await import('@astrojs/vercel');
    return vercel();
  }
  const { default: node } = await import('@astrojs/node');
  return node({
    mode: 'standalone',
  });
}

export default defineConfig({
  output: 'server',
  adapter: await resolveAdapter(),
  integrations: [svelte()],
  security: {
    checkOrigin: false,
  },
  server: {
    host: true,
    port: 4321,
  },
  vite: {
    // Cache dev dipisah: build saat `npm run dev` aktif membuat modul dev gagal dimuat (504)
    cacheDir: process.argv.includes('dev') ? 'node_modules/.vite-dev' : 'node_modules/.vite',
    optimizeDeps: { include: ['@supabase/supabase-js', 'read-excel-file/browser'] },
    build: {
      cssMinify: true,
    },
  },
});
