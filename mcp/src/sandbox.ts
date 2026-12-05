/**
 * Runs the JavaScript an AI sends, in QuickJS compiled to WebAssembly: a fresh
 * runtime per run, with no network, no files and no clock beyond its deadline.
 * The only way out is the functions it's handed, and only JSON text crosses.
 */
import { newQuickJSWASMModuleFromVariant, newVariant, type QuickJSHandle, type QuickJSSyncVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';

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
  /** The most a swimsync.* call may be passed, as JSON. The code itself is at most 500,000 characters. */
  argChars: 1_000_000,
};

// Evaluated in the sandbox before the code. It builds `swimsync` and `console`
// from the two host functions, which the code itself can't reach, and returns
// `finish`, which turns what the code returned or threw into text. Everything
// that leaves the sandbox is cut to size here first: the sandbox's memory is
// capped, but the Worker's own memory would take anything that crossed.
const PRELUDE = `(function (host, log, namesJson, limitsJson) {
  'use strict';
  const { parse, stringify } = JSON;
  const names = parse(namesJson);
  const { argChars, logChars, resultChars } = parse(limitsJson);
  // Kept now, before the code runs, so the code can't change them under us.
  const toText = String;
  const call = Function.prototype.call;
  const slice = call.bind(String.prototype.slice);
  const map = call.bind(Array.prototype.map);
  const join = call.bind(Array.prototype.join);
  const cut = (value, max, what) => {
    const text = typeof value === 'string' ? value : toText(value);
    return text.length > max ? slice(text, 0, max) + '\\n… ' + what + ' cut at ' + max + ' characters.' : text;
  };
  const problem = (message) => {
    const error = new Error(message);
    error.name = 'PROBLEM';
    return error;
  };
  const api = {};
  for (const name of names) {
    api[name] = function (...args) {
      const sent = stringify(args, (k, v) => (v === undefined ? null : v));
      if (sent.length > argChars) throw problem("That's too much to pass to swimsync." + name + ' at once. For a big meet file, use swimsync.upload() and pass its link.');
      const reply = parse(host(name, sent));
      if ('error' in reply) throw problem(reply.error);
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
  const print = (...values) => log(cut(join(map(values, show), ' '), logChars, 'console output'));
  globalThis.console = { log: print, info: print, warn: print, error: print, debug: print };
  return function finish(failed, value) {
    if (!failed) {
      const text = value === undefined || typeof value === 'string' ? value : stringify(value, null, 1);
      return text === undefined ? undefined : cut(text, resultChars, 'The result was');
    }
    const e = value !== null && typeof value === 'object' ? value : { message: value };
    const message = e.message === undefined ? value : e.message;
    return stringify({ name: cut(e.name ?? '', 200, 'The name was'), message: cut(message, resultChars, 'The message was'), stack: cut(e.stack ?? '', 2000, 'The stack was') });
  };
})`;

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
  let finish: QuickJSHandle | undefined;
  const fail = (message: string): RunResult => ({ text: [...logs, message].join('\n'), isError: true });

  /**
   * A string from the sandbox, read only if it's no longer than `max`. The prelude cuts what it sends,
   * but the code runs after it and might find a way around that, so the length is checked here too.
   */
  const textOf = (handle: QuickJSHandle, max: number): string | undefined => {
    if (context.typeof(handle) !== 'string') return undefined;
    const lengthHandle = context.getProp(handle, 'length');
    const length = context.getNumber(lengthHandle);
    lengthHandle.dispose();
    return length <= max ? context.getString(handle) : undefined;
  };
  // Room for the note saying where a cut was made, and for JSON's escapes in an error.
  const resultMax = limits.resultChars + 200;
  const errorMax = 6 * (limits.resultChars + 2_500);

  /** What the code returned (or threw, if `failed`) as text, made inside the sandbox. */
  const shown = (failed: boolean, handle: QuickJSHandle): { text: string | undefined } | { error: QuickJSHandle } | { tooLong: true } => {
    const out = context.callFunction(finish!, context.undefined, failed ? context.true : context.false, handle);
    if (out.error) return { error: out.error };
    try {
      if (context.typeof(out.value) === 'undefined') return { text: undefined };
      const text = textOf(out.value, failed ? errorMax : resultMax);
      return text === undefined ? { tooLong: true } : { text };
    } finally {
      out.value.dispose();
    }
  };
  const settle = (failed: boolean, handle: QuickJSHandle): RunResult => {
    let r = shown(failed, handle);
    if ('error' in r) {
      // Turning it into text threw, as JSON does for a circular object: report that error instead.
      const thrown = r.error;
      r = shown(true, thrown);
      thrown.dispose();
      if ('error' in r) {
        r.error.dispose();
        return fail("The code's result couldn't be shown.");
      }
      failed = true;
    }
    if ('tooLong' in r) return fail("The code's result was too long to show.");
    if (failed) return fail(describe(JSON.parse(r.text!), limits));
    if (r.text === undefined) {
      const hint = 'The code finished without returning anything. End it with return, like return swimsync.guide().';
      return logs.length ? { text: logs.join('\n'), isError: false } : fail(hint);
    }
    return { text: [...logs, r.text].join('\n'), isError: false };
  };

  try {
    const host = context.newFunction('host', (nameHandle, argsHandle) => {
      const name = textOf(nameHandle, 100) ?? '';
      let reply: unknown;
      try {
        if (++calls > limits.calls) throw new Error(`That's more than ${limits.calls} swimsync calls in one run. Do less per run.`);
        if (Date.now() > deadline) throw new Error(TIMED_OUT);
        const args = textOf(argsHandle, limits.argChars);
        if (!Object.hasOwn(functions, name)) throw new Error('There is no such swimsync function.');
        if (args === undefined) throw new Error(`That's too much to pass to swimsync.${name} at once.`);
        const value = functions[name]!(...(JSON.parse(args) as unknown[]));
        reply = { ok: value ?? null };
      } catch (e) {
        reply = { error: e instanceof Error ? e.message : String(e) };
      }
      return context.newString(JSON.stringify(reply));
    });
    const log = context.newFunction('log', (textHandle) => {
      if (logChars > limits.logChars) return;
      const text = textOf(textHandle, limits.logChars + 200) ?? `… console output cut at ${limits.logChars} characters.`;
      logChars += text.length;
      logs.push(logChars > limits.logChars ? `${text.slice(0, 200)}\n… console output cut at ${limits.logChars} characters.` : text);
    });
    const names = context.newString(JSON.stringify(Object.keys(functions)));
    const sizes = context.newString(JSON.stringify({ argChars: limits.argChars, logChars: limits.logChars, resultChars: limits.resultChars }));
    const prelude = context.unwrapResult(context.evalCode(PRELUDE, 'prelude.js'));
    finish = context.unwrapResult(context.callFunction(prelude, context.undefined, host, log, names, sizes));
    for (const handle of [prelude, host, log, names, sizes]) handle.dispose();

    // A single expression comes back as is; anything else is a function body that returns its answer.
    const body = code.replace(/[\s;]+$/, '');
    let compiled = context.evalCode(`(async () => (\n${body}\n))()`, 'code.js');
    if (compiled.error) {
      compiled.error.dispose();
      compiled = context.evalCode(`(async () => {\n${code}\n})()`, 'code.js');
    }
    if (compiled.error) {
      const r = settle(true, compiled.error);
      compiled.error.dispose();
      return r;
    }
    const promise = compiled.value;
    const jobs = runtime.executePendingJobs();
    if (jobs.error) {
      promise.dispose();
      const r = settle(true, jobs.error);
      jobs.error.dispose();
      return r;
    }
    const state = context.getPromiseState(promise);
    promise.dispose();
    if (state.type === 'pending') return fail("The code is waiting on something that will never finish. The swimsync functions aren't async: call them without await.");
    const failed = state.type === 'rejected';
    const handle = failed ? state.error : state.value;
    const r = settle(failed, handle);
    handle.dispose();
    return r;
  } catch (e) {
    return fail(describe(e, limits));
  } finally {
    try {
      finish?.dispose();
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
