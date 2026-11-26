// Browser-only code runner. JavaScript and Python each run in a Web Worker.
//
// Live input: while a program waits for input() / prompt(), the worker sleeps on a
// SharedArrayBuffer and the page hands it the typed line. That needs a
// cross-origin-isolated page (see next.config.mjs). Where it isn't available we fall
// back to "type the inputs in advance" (the `stdin` option).
export type RunResult = { ok: boolean; output: string; error?: string };
export type RunOpts = {
  stdin?: string[]; // pre-supplied input lines; when set, the program never waits
  onOutput?: (text: string) => void;
  onInput?: () => void; // the program is waiting for a line: call session.provide(line)
  timeoutMs?: number;
};
export type Session = { promise: Promise<RunResult>; provide: (line: string) => void; stop: () => void };

const SAB_BYTES = 65536;
const TIMEOUT = "Stopped: the program ran for too long (is there an infinite loop?)";

const COMMON = `
let flag = null, bytes = null;
const dec = new TextDecoder();
self.__lines = null;
function readLine() {
  if (self.__lines) return self.__lines.length ? self.__lines.shift() : null;
  if (!flag) return null;
  Atomics.store(flag, 0, 0);
  self.postMessage({ type: "need-input" });
  Atomics.wait(flag, 0, 0);
  const n = flag[1];
  return dec.decode(bytes.slice(0, n));
}
const send = (text) => self.postMessage({ type: "out", text });
`;

const JS_WORKER = COMMON + `
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === "init") { flag = new Int32Array(m.sab, 0, 2); bytes = new Uint8Array(m.sab, 8); return; }
  self.__lines = m.stdin ? [...m.stdin] : null;
  const fmt = (v) => { if (typeof v === 'string') return v; try { return JSON.stringify(v); } catch { return String(v); } };
  console.log = (...a) => send(a.map(fmt).join(' ') + '\\n');
  globalThis.prompt = (msg) => { if (msg) send(String(msg)); return readLine(); };
  try { (0, eval)(m.code); self.postMessage({ type: "done", ok: true }); }
  catch (err) { self.postMessage({ type: "done", ok: false, error: String(err) }); }
};`;

const PY_WORKER = COMMON + `
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");
const ready = loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/" });
const trim = (msg) => { const i = msg.indexOf('File "<exec>"'); return i >= 0 ? "Traceback (most recent call last):\\n  " + msg.slice(i) : msg; };
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") { flag = new Int32Array(m.sab, 0, 2); bytes = new Uint8Array(m.sab, 8); return; }
  const py = await ready;
  self.__lines = m.stdin ? [...m.stdin] : null;
  const o = new TextDecoder(), er = new TextDecoder();
  py.setStdout({ write: (b) => { send(o.decode(b, { stream: true })); return b.length; } });
  py.setStderr({ write: (b) => { send(er.decode(b, { stream: true })); return b.length; } });
  py.setStdin({ stdin: () => { const l = readLine(); return l === null ? undefined : l; } });
  try {
    const g = py.globals.get("dict")();
    await py.runPythonAsync(m.code, { globals: g });
    g.destroy();
    self.postMessage({ type: "done", ok: true });
  } catch (err) {
    self.postMessage({ type: "done", ok: false, error: trim(String((err && err.message) || err)) });
  }
};`;

export function supportsLiveInput() {
  return typeof window !== "undefined" && typeof SharedArrayBuffer !== "undefined" && (window as any).crossOriginIsolated === true;
}

const sabs = new WeakMap<Worker, SharedArrayBuffer>();

function makeWorker(src: string) {
  const w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  if (supportsLiveInput()) {
    const sab = new SharedArrayBuffer(8 + SAB_BYTES);
    sabs.set(w, sab);
    w.postMessage({ type: "init", sab });
  }
  return w;
}

function execute(worker: Worker, code: string, opts: RunOpts, limit: number, onKill: () => void): Session {
  let out = "";
  let waiting = false;
  let done = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolve!: (r: RunResult) => void;
  const promise = new Promise<RunResult>((r) => (resolve = r));

  const finish = (r: RunResult) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    resolve(r);
  };
  const kill = (error: string) => {
    worker.terminate();
    onKill();
    finish({ ok: false, output: out, error });
  };
  // The clock runs while the program is computing; it pauses while it waits for the student to type.
  const arm = () => {
    clearTimeout(timer);
    if (!waiting && !done) timer = setTimeout(() => kill(TIMEOUT), limit);
  };

  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === "out") {
      out += m.text;
      opts.onOutput?.(m.text);
      arm();
    } else if (m.type === "need-input") {
      waiting = true;
      clearTimeout(timer);
      opts.onInput?.();
    } else if (m.type === "done") {
      finish({ ok: m.ok, output: out, error: m.error });
    }
  };
  worker.onerror = (e) => finish({ ok: false, output: out, error: e.message || "Worker error" });

  worker.postMessage({ type: "run", code, stdin: opts.stdin });
  arm();

  return {
    promise,
    provide(line: string) {
      const sab = sabs.get(worker);
      if (!waiting || !sab) return;
      const data = new TextEncoder().encode(line).slice(0, SAB_BYTES);
      new Uint8Array(sab, 8).set(data);
      const flag = new Int32Array(sab, 0, 2);
      Atomics.store(flag, 1, data.length);
      Atomics.store(flag, 0, 1);
      Atomics.notify(flag, 0);
      waiting = false;
      arm();
    },
    stop: () => kill("Stopped"),
  };
}

let pyWorker: Worker | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function getPython(): Promise<Worker | null> {
  if (pyWorker) return pyWorker;
  const w = makeWorker(PY_WORKER);
  pyWorker = w;
  // The first run downloads Python, so give it a long limit.
  const r = await execute(w, "pass", { stdin: [] }, 60000, () => {
    if (pyWorker === w) pyWorker = null;
  }).promise;
  if (!r.ok) {
    if (pyWorker === w) pyWorker = null;
    return null;
  }
  return w;
}

export function startRun(language: string, code: string, opts: RunOpts = {}): Session {
  let inner: Session | null = null;
  let cancelled = false;
  const stopped: RunResult = { ok: false, output: "", error: "Stopped" };

  const promise = queue.then(async (): Promise<RunResult> => {
    if (cancelled) return stopped;
    if (language === "python") {
      const w = await getPython();
      if (cancelled) return stopped;
      if (!w) return { ok: false, output: "", error: "Could not start Python. Check your connection and try again." };
      inner = execute(w, code, opts, opts.timeoutMs ?? 10000, () => {
        if (pyWorker === w) pyWorker = null;
      });
      return inner.promise;
    }
    const w = makeWorker(JS_WORKER);
    inner = execute(w, code, opts, opts.timeoutMs ?? 5000, () => {});
    const r = await inner.promise;
    w.terminate();
    return r;
  });
  queue = promise.catch(() => undefined);

  return {
    promise,
    provide: (l) => inner?.provide(l),
    stop: () => {
      cancelled = true;
      inner?.stop();
    },
  };
}

export function warmPython() {
  void startRun("python", "pass", { stdin: [] }).promise;
}

const clean = (s: string) => s.replace(/\r\n/g, "\n").trim();

export type TestCase = { run: string; expected: string; input?: string };

export async function runTests(language: string, code: string, tests: TestCase[]) {
  let passed = 0;
  for (const t of tests) {
    const r = await startRun(language, code + "\n" + t.run, { stdin: t.input !== undefined ? t.input.split("\n") : [] }).promise;
    if (r.ok && clean(r.output) === clean(t.expected)) passed++;
  }
  return { passed, total: tests.length };
}
