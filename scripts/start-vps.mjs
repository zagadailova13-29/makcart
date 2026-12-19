import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const adapter = new URL('./node-db.mjs', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') return { url: adapter, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
const { startProdServer } = await import('vinext/server/prod-server');
await startProdServer({
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 3000),
  outDir: resolve(process.env.ANYMA_BUILD_DIR || 'dist'),
});
