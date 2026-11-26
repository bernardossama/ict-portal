"use client";
import { useEffect, useRef, useState } from "react";
import CodeEditor from "./CodeEditor";
import { runTests, startRun, supportsLiveInput, type Session, type TestCase } from "@/lib/runner";

export default function CodeRunPanel({
  language,
  code,
  onChange,
  tests,
  allowCheck,
}: {
  language: string;
  code: string;
  onChange: (v: string) => void;
  tests: TestCase[];
  allowCheck: boolean;
}) {
  const [live, setLive] = useState(false);
  const [out, setOut] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [running, setRunning] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [line, setLine] = useState("");
  const [stdinText, setStdinText] = useState("");
  const session = useRef<Session | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const termRef = useRef<HTMLDivElement>(null);

  useEffect(() => setLive(supportsLiveInput()), []);
  useEffect(() => {
    if (waiting) inputRef.current?.focus();
    termRef.current?.scrollTo({ top: termRef.current.scrollHeight });
  }, [waiting, out]);
  useEffect(() => () => session.current?.stop(), []);

  const usesInput = /\binput\s*\(|\bprompt\s*\(/.test(code);

  async function run() {
    setOut("");
    setError("");
    setNote("");
    setRunning(true);
    setWaiting(false);
    const append = (t: string) => setOut((o) => o + t);
    const s = live
      ? startRun(language, code, { onOutput: append, onInput: () => setWaiting(true) })
      : startRun(language, code, { onOutput: append, stdin: stdinText === "" ? [] : stdinText.split("\n") });
    session.current = s;
    const r = await s.promise;
    session.current = null;
    setRunning(false);
    setWaiting(false);
    if (r.error && r.error !== "Stopped") setError(r.error);
    else if (r.error === "Stopped") setNote("Stopped");
    else if (!r.output) setNote("Finished with no output");
  }

  function sendLine(e: React.FormEvent) {
    e.preventDefault();
    if (!waiting) return;
    session.current?.provide(line);
    setOut((o) => o + line + "\n");
    setLine("");
    setWaiting(false);
  }

  async function check() {
    setChecking(true);
    setOut("");
    setError("");
    const r = await runTests(language, code, tests);
    setNote(`${r.passed} of ${r.total} tests passed`);
    setChecking(false);
  }

  const showTerminal = running || out || error || note;

  return (
    <div className="space-y-2">
      <CodeEditor language={language} value={code} onChange={onChange} />
      <div className="flex flex-wrap gap-2">
        {running ? (
          <button type="button" className="btn bg-red-700 hover:bg-red-800" onClick={() => session.current?.stop()}>
            Stop
          </button>
        ) : (
          <button type="button" className="btn" disabled={checking} onClick={run}>
            Run code
          </button>
        )}
        {allowCheck && (
          <button type="button" className="btn-secondary" disabled={running || checking} onClick={check}>
            {checking ? "Checking…" : "Check against tests"}
          </button>
        )}
      </div>

      {!live && usesInput && (
        <label className="block text-sm">
          Inputs for your program, one line for each {language === "python" ? "input()" : "prompt()"} call
          <textarea className="input mt-1 min-h-[70px] font-mono" value={stdinText} onChange={(e) => setStdinText(e.target.value)} placeholder={"5\nhello"} />
        </label>
      )}

      {showTerminal && (
        <div ref={termRef} className="max-h-72 overflow-y-auto rounded-md bg-slate-900 p-3 font-mono text-sm text-slate-100">
          {running && !out && !waiting && <div className="text-slate-400">Running…</div>}
          <pre className="whitespace-pre-wrap break-words">{out}</pre>
          {waiting && (
            <form onSubmit={sendLine} className="flex items-center gap-2">
              <span className="text-emerald-400">›</span>
              <input
                ref={inputRef}
                value={line}
                onChange={(e) => setLine(e.target.value)}
                className="flex-1 bg-transparent text-slate-100 outline-none"
                aria-label="Program input. Press Enter to send."
                autoComplete="off"
                spellCheck={false}
              />
            </form>
          )}
          {error && <pre className="mt-1 whitespace-pre-wrap break-words text-red-300">{error}</pre>}
          {note && <div className="text-slate-400">{note}</div>}
        </div>
      )}
    </div>
  );
}
