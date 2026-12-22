// Lets a script in Node use the site's own modules, so that seeding and testing
// go through exactly the code a visitor runs.

import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const web = new URL('../../web/', import.meta.url);

/** What a browser gives the site and Node does not. */
function browserStorage() {
  const kept = new Map();
  return {
    getItem: (name) => kept.get(name) ?? null,
    setItem: (name, value) => void kept.set(name, String(value)),
    removeItem: (name) => void kept.delete(name),
    clear: () => kept.clear(),
  };
}

export async function openSite() {
  // tlock-js prints every signature it receives.
  const print = console.log;
  console.log = (...words) => String(words[0]).startsWith('beacon received') || print(...words);
  Object.defineProperty(globalThis, 'localStorage', { value: browserStorage(), configurable: true });
  const vite = createRequire(new URL('package.json', web)).resolve('vite');
  const { createServer } = await import(pathToFileURL(vite));
  const server = await createServer({
    configFile: false,
    root: fileURLToPath(web),
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  return {
    /** A module of the site by its name in web/src/lib. */
    load: (name) => server.ssrLoadModule(`/src/lib/${name}.ts`),
    /** The very copy of the SDK that those modules use, so that both sides know each other's classes. */
    stellar: () => import(new URL('node_modules/@stellar/stellar-sdk/lib/esm/base/index.js', web)),
    close: () => server.close(),
  };
}
