/**
 * Runs the JavaScript an AI sends, in QuickJS compiled to WebAssembly: a fresh
 * runtime per run, with no network, no files and no clock beyond its deadline.
 * The only way out is the functions it's handed, and only JSON text crosses.
 */
import { newQuickJSWASMModuleFromVariant, newVariant, type QuickJSSyncVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';

export type Functions = Record<string, (...args: unknown[]) => unknown>;

// QuickJS's own memory limit doesn't hold in this build (it counts each
// allocation as 8 bytes), so the WebAssembly memory itself is capped: past
// it, QuickJS runs out of memory and the code stops. Memory only grows, so a
// module that has grown past half the cap is replaced before the next run.
const PAGE = 64 * 1024;
const WASM_MAX_BYTES = 64 * 1024 * 1024;

export interface Engine {
  QuickJS: QuickJSWASMModule;
  /** True once a run has grown the memory enough that the next should get a fresh engine. */
  worn(): boolean;
}

/** `imported` is @jitl/quickjs-wasmfile-release-sync's default export, which its types describe as CommonJS. */
export async function loadEngine(imported: unknown, wasmModule?: WebAssembly.Module): Promise<Engine> {
  const variant = ((imported as { default?: unknown }).default ?? imported) as QuickJSSyncVariant;
  const wasmMemory = new WebAssembly.Memory({ initial: 256, maximum: WASM_MAX_BYTES / PAGE });
  const QuickJS = await newQuickJSWASMModuleFromVariant(newVariant(variant, { wasmMemory, ...(wasmModule ? { wasmModule } : {}) }));
  return { QuickJS, worn: () => wasmMemory.buffer.byteLength > WASM_MAX_BYTES / 2 };
}

export interface RunResult {
  text: string;
  isError: boolean;
}

export const LIMITS = {
  ms: 5_000,
  /**
   * QuickJS checks in about every 10,000 operations. On Cloudflare the clock stands still while code
   * runs, so the deadline alone never fires there: this many checks stops a runaway loop (an empty
   * one in about 2.5 s), and the Worker's own CPU limit (wrangler.toml) backs it up.
   */
  steps: 20_000,
  /** swimsync.* calls a run may make. They run outside QuickJS, so they're counted, and each checks the deadline. */
  calls: 50,
  stackBytes: 512 * 1024,
  resultChars: 100_000,
  logChars: 20_000,
};

// Evaluated in the sandbox before the code. It builds `swimsync` and `console`
// from the two host functions, which the code itself can't reach.
const PRELUDE = `(function (host, log, namesJson) {
  'use strict';
  const { parse, stringify } = JSON;
  const names = parse(namesJson);
  const api = {};
  for (const name of names) {
    api[name] = function (...args) {
      const reply = parse(host(name, stringify(args, (k, v) => (v === undefined ? null : v))));
      if ('error' in reply) {
        const error = new Error(reply.error);
        error.name = 'PROBLEM';
        throw error;
      }
      return reply.ok;
    };
  }
  const listed = names.map((n) => 'swimsync.' + n).join(', ');
  globalThis.swimsync = new Proxy(Object.freeze(api), {
    get(target, key) {
      if (typeof key === 'symbol' || key in target) return target[key];
      if (key === 'then' || key === 'toJSON') return undefined;
      throw new TypeError('There is no swimsync.' + String(key) + '. The functions are ' + listed + '.');
    },
  });
  const show = (v) => (typeof v === 'string' ? v : v instanceof Error ? v.name + ': ' + v.message : stringify(v));
  const print = (...values) => log(values.map(show).join(' '));
  globalThis.console = { log: print, info: print, warn: print, error: print, debug: print };
})`;

const clip = (text: string, max: number, what: string) => (text.length > max ? `${text.slice(0, max)}\n… ${what} cut at ${max} characters.` : text);

/** Run `code`, a function body (or a single expression), and return what it returns as text. */
export function runCode(QuickJS: QuickJSWASMModule, code: string, functions: Functions, limits = LIMITS): RunResult {
  const runtime = QuickJS.newRuntime();
  runtime.setMaxStackSize(limits.stackBytes);
  const deadline = Date.now() + limits.ms;
  let steps = 0;
  runtime.setInterruptHandler(() => ++steps > limits.steps || Date.now() > deadline);
  const context = runtime.newContext();
  const logs: string[] = [];
  let logChars = 0;
  let calls = 0;
  const fail = (message: string): RunResult => ({ text: [...logs, message].join('\n'), isError: true });
  try {
    const host = context.newFunction('host', (nameHandle, argsHandle) => {
      const name = context.getString(nameHandle);
      let reply: unknown;
      try {
        if (++calls > limits.calls) throw new Error(`That's more than ${limits.calls} swimsync calls in one run. Do less per run.`);
        if (Date.now() > deadline) throw new Error(TIMED_OUT);
        const value = functions[name]!(...(JSON.parse(context.getString(argsHandle)) as unknown[]));
        reply = { ok: value ?? null };
      } catch (e) {
        reply = { error: e instanceof Error ? e.message : String(e) };
      }
      return context.newString(JSON.stringify(reply));
    });
    const log = context.newFunction('log', (textHandle) => {
      const text = context.getString(textHandle);
      if (logChars > limits.logChars) return;
      logChars += text.length;
      logs.push(logChars > limits.logChars ? `${text.slice(0, 200)}\n… console output cut at ${limits.logChars} characters.` : text);
    });
    const names = context.newString(JSON.stringify(Object.keys(functions)));
    const prelude = context.unwrapResult(context.evalCode(PRELUDE, 'prelude.js'));
    context.unwrapResult(context.callFunction(prelude, context.undefined, host, log, names)).dispose();
    for (const handle of [prelude, host, log, names]) handle.dispose();

    // A single expression comes back as is; anything else is a function body that returns its answer.
    const body = code.replace(/[\s;]+$/, '');
    let compiled = context.evalCode(`(async () => (\n${body}\n))()`, 'code.js');
    if (compiled.error) {
      compiled.error.dispose();
      compiled = context.evalCode(`(async () => {\n${code}\n})()`, 'code.js');
    }
    if (compiled.error) {
      const e = context.dump(compiled.error);
      compiled.error.dispose();
      return fail(describe(e, limits));
    }
    const promise = compiled.value;
    const jobs = runtime.executePendingJobs();
    if (jobs.error) {
      const e = context.dump(jobs.error);
      jobs.error.dispose();
      promise.dispose();
      return fail(describe(e, limits));
    }
    const state = context.getPromiseState(promise);
    promise.dispose();
    if (state.type === 'pending') return fail("The code is waiting on something that will never finish. The swimsync functions aren't async: call them without await.");
    if (state.type === 'rejected') {
      const e = context.dump(state.error);
      state.error.dispose();
      return fail(describe(e, limits));
    }
    const value = context.dump(state.value);
    state.value.dispose();
    if (value === undefined) {
      const hint = 'The code finished without returning anything. End it with return, like return swimsync.guide().';
      return logs.length ? { text: logs.join('\n'), isError: false } : fail(hint);
    }
    const shown = typeof value === 'string' ? value : JSON.stringify(value, null, 1);
    return { text: [...logs, clip(shown, limits.resultChars, 'The result was')].join('\n'), isError: false };
  } catch (e) {
    return fail(describe(e, limits));
  } finally {
    try {
      context.dispose();
      runtime.dispose();
    } catch {
      // A runtime that ran out of memory may not tear down cleanly; it's never reused.
    }
  }
}

const TIMED_OUT = 'The code ran too long and was stopped. Do less per run.';

function describe(e: unknown, limits: typeof LIMITS): string {
  const err = (e && typeof e === 'object' ? e : { message: String(e) }) as { name?: string; message?: string; stack?: string };
  const message = String(err.message ?? e);
  if (err.name === 'InternalError' && /interrupted/i.test(message)) return TIMED_OUT;
  if (/out of memory/i.test(message)) return 'The code ran out of memory.';
  if (err.name === 'PROBLEM') return `PROBLEM: ${message}`;
  const line = /code\.js:(\d+)/.exec(err.stack ?? '');
  const where = line && Number(line[1]) > 1 ? ` (line ${Number(line[1]) - 1} of your code)` : '';
  const name = err.name && err.name !== 'Error' ? `${err.name}: ` : '';
  return `${name}${message}${where}`;
}
