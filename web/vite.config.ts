import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

/** tlock-js prints every signature it receives to the console. Visitors do not need that. */
const quietClock: Plugin = {
  name: 'quiet-clock',
  transform: (code, id) => (id.includes('timelock-decrypter') ? { code: code.replace(/console\.log\(`beacon received[^;]*;/, ''), map: null } : undefined),
};

// Paths from the root, so that a mistyped address like /a/b still shows the first page.
export default defineConfig({
  base: '/',
  plugins: [quietClock, svelte()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1400 },
});
