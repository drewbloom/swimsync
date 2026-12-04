/** The Cloudflare Worker: keeps one QuickJS engine per isolate, replaced when a run has worn it, and hands each request to the server. */
import variant from '@jitl/quickjs-wasmfile-release-sync';
// Wrangler compiles an import whose path ends in .wasm into a WebAssembly.Module.
import wasmModule from '../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm';
import { handle, type Env } from './app.ts';
import { loadEngine, type Engine } from './sandbox.ts';

// Started as the isolate loads, so a request doesn't wait for it.
let engine: Promise<Engine> | undefined = loadEngine(variant, wasmModule);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    engine ??= loadEngine(variant, wasmModule);
    const current = await engine;
    try {
      return await handle(request, env, current.QuickJS);
    } finally {
      if (current.worn()) engine = undefined;
    }
  },
};
