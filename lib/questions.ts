import { seededShuffle } from "./shuffle";

export type QType = "MCQ" | "MATCHING" | "ESSAY" | "WRITE_CODE" | "FIND_ERROR" | "GUESS_OUTPUT";
export const QTYPES: QType[] = ["MCQ", "MATCHING", "ESSAY", "WRITE_CODE", "FIND_ERROR", "GUESS_OUTPUT"];

export const LABELS: Record<QType, string> = {
  MCQ: "Multiple choice",
  MATCHING: "Matching",
  ESSAY: "Short essay",
  WRITE_CODE: "Write code",
  FIND_ERROR: "Find the error",
  GUESS_OUTPUT: "Guess the output",
};

export const sectionOf = (t: QType): "THEORY" | "PROGRAMMING" =>
  t === "MCQ" || t === "MATCHING" || t === "ESSAY" ? "THEORY" : "PROGRAMMING";

export type Row = Record<string, string>;
export type Parsed = { type: QType; prompt: string; points: number; data: any };

const norm = (s?: string) => (s ?? "").trim();

function lang(s: string): "javascript" | "python" | null {
  const v = s.toLowerCase();
  if (v === "javascript" || v === "js") return "javascript";
  if (v === "python" || v === "py") return "python";
  return null;
}

// Tests: JSON [{"run":"...","input":"line1\nline2","expected":"..."}]
//   or lines / `;;` of:  run <<< input1|input2 => expected   (the `<<< ...` part is optional)
export type TestCase = { run: string; expected: string; input?: string };

export function parseTests(raw: string): TestCase[] {
  const s = raw.trim();
  if (s.startsWith("[")) {
    const arr = JSON.parse(s);
    if (!Array.isArray(arr) || !arr.length || arr.some((t) => typeof t.run !== "string" || typeof t.expected !== "string"))
      throw new Error('tests JSON must look like [{"run":"...","expected":"..."}]');
    return arr.map((t: any) => ({ run: t.run, expected: t.expected, ...(typeof t.input === "string" ? { input: t.input } : {}) }));
  }
  const tests = s
    .split(/;;|\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.lastIndexOf("=>");
      if (i < 0) throw new Error(`test "${l}" needs "=>" between the call and the expected output`);
      const left = l.slice(0, i).trim();
      const expected = l.slice(i + 2).trim();
      const j = left.lastIndexOf("<<<");
      if (j < 0) return { run: left, expected };
      return { run: left.slice(0, j).trim(), expected, input: left.slice(j + 3).trim().split("|").map((x) => x.trim()).join("\n") };
    });
  if (!tests.length) throw new Error("at least one test is needed");
  return tests;
}

export function parseRow(row: Row): Parsed | string {
  const type = norm(row.type).toUpperCase() as QType;
  if (!QTYPES.includes(type)) return `unknown type "${row.type ?? ""}"`;
  const prompt = norm(row.prompt);
  if (!prompt) return "prompt is empty";
  const points = parseInt(norm(row.points) || "1", 10);
  if (!Number.isFinite(points) || points < 1) return "points must be a positive whole number";

  try {
    switch (type) {
      case "MCQ":
      case "FIND_ERROR":
      case "GUESS_OUTPUT": {
        const opts = ["a", "b", "c", "d"]
          .map((l, i) => ({ letter: "ABCD"[i], text: norm(row["option_" + l]) }))
          .filter((o) => o.text);
        if (opts.length < 2) return "needs at least two options";
        const correct = opts.findIndex((o) => o.letter === norm(row.correct).toUpperCase());
        if (correct < 0) return "correct must be A, B, C or D and match a filled option";
        const data: any = { options: opts.map((o) => o.text), correct };
        if (type !== "MCQ") {
          const l = lang(norm(row.language));
          if (!l) return "language must be javascript or python";
          const code = (row.code ?? "").replace(/\r\n/g, "\n").replace(/^\n+/, "").replace(/\s+$/, "");
          if (!code) return "code is empty";
          data.language = l;
          data.code = code;
        }
        return { type, prompt, points, data };
      }
      case "MATCHING": {
        const pairs = norm(row.pairs)
          .split(/\|\||\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((p) => {
            const [t, ...d] = p.split("::");
            return { term: t.trim(), definition: d.join("::").trim() };
          });
        if (pairs.length < 2) return 'matching needs at least two pairs written as "term::definition||term::definition"';
        if (pairs.some((p) => !p.term || !p.definition)) return "every pair needs a term and a definition";
        if (new Set(pairs.map((p) => p.term)).size !== pairs.length) return "terms must be unique";
        if (new Set(pairs.map((p) => p.definition)).size !== pairs.length) return "definitions must be unique";
        return { type, prompt, points, data: { pairs } };
      }
      case "ESSAY":
        return { type, prompt, points, data: {} };
      case "WRITE_CODE": {
        const l = lang(norm(row.language));
        if (!l) return "language must be javascript or python";
        const tests = parseTests(row.tests ?? "");
        const starterCode = (row.starter_code ?? "").replace(/\r\n/g, "\n");
        return { type, prompt, points, data: { language: l, starterCode, tests } };
      }
    }
  } catch (e: any) {
    return e?.message ?? "invalid row";
  }
  return "invalid row";
}

// ---- what the student's browser receives (no correct answers, shuffled) ----
type Base = { id: string; prompt: string; points: number };
export type ClientQuestion =
  | (Base & { type: "MCQ" | "FIND_ERROR" | "GUESS_OUTPUT"; code?: string; language?: string; options: { i: number; text: string }[] })
  | (Base & { type: "MATCHING"; terms: string[]; definitions: string[] })
  | (Base & { type: "ESSAY" })
  | (Base & { type: "WRITE_CODE"; language: string; starterCode: string; tests: TestCase[] });
export type WriteCodeQuestion = Extract<ClientQuestion, { type: "WRITE_CODE" }>;

export function toClient(q: { id: string; type: QType; prompt: string; points: number; data: any }, seed: string): ClientQuestion {
  const base: Base = { id: q.id, prompt: q.prompt, points: q.points };
  const d = q.data;
  switch (q.type) {
    case "MCQ":
    case "FIND_ERROR":
    case "GUESS_OUTPUT": {
      const opts = (d.options as string[]).map((text, i) => ({ i, text }));
      return { ...base, type: q.type, code: d.code, language: d.language, options: seededShuffle(opts, seed + q.id) };
    }
    case "MATCHING":
      return {
        ...base,
        type: "MATCHING",
        terms: seededShuffle<string>(d.pairs.map((p: any) => p.term), seed + q.id + "t"),
        definitions: seededShuffle<string>(d.pairs.map((p: any) => p.definition), seed + q.id + "d"),
      };
    case "ESSAY":
      return { ...base, type: "ESSAY" };
    case "WRITE_CODE":
      return { ...base, type: "WRITE_CODE", language: d.language, starterCode: d.starterCode ?? "", tests: d.tests };
  }
}

// ---- server-side grading. Returns points earned, or null when a teacher must mark it ----
export function grade(q: { type: QType; points: number; data: any }, ans: any): number | null {
  const d = q.data;
  switch (q.type) {
    case "MCQ":
    case "FIND_ERROR":
    case "GUESS_OUTPUT":
      return ans === d.correct ? q.points : 0;
    case "MATCHING": {
      if (!ans || typeof ans !== "object") return 0;
      const right = d.pairs.filter((p: any) => ans[p.term] === p.definition).length;
      return Math.round((right / d.pairs.length) * q.points * 100) / 100;
    }
    case "ESSAY":
      return null;
    case "WRITE_CODE": {
      // The browser runs the tests; the server only caps the claimed result.
      const passed = Math.max(0, Math.min(d.tests.length, Number(ans?.passed) || 0));
      return Math.round((passed / d.tests.length) * q.points * 100) / 100;
    }
  }
  return 0;
}
