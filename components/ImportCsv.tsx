"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";

export default function ImportCsv({ assessmentId }: { assessmentId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([]);
  const [busy, setBusy] = useState(false);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg("");
    setErrors([]);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: async (r) => {
        const res = await fetch("/api/questions/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assessmentId, rows: r.data }),
        });
        const body = await res.json();
        setBusy(false);
        e.target.value = "";
        if (!res.ok) {
          setErrors(body.errors ?? []);
          setMsg(body.error ?? "Nothing was imported. Fix the rows below and upload again.");
          return;
        }
        setMsg(`Imported ${body.imported} questions`);
        router.refresh();
      },
      error: () => {
        setBusy(false);
        setMsg("Could not read that file");
      },
    });
  }

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Import questions from CSV</h3>
        <a className="text-sm text-accent underline" href="/question-template.csv" download>
          Download template
        </a>
      </div>
      <input type="file" accept=".csv,text/csv" onChange={onFile} disabled={busy} className="block text-sm" />
      {busy && <p className="text-sm">Importing…</p>}
      {msg && <p className="text-sm text-slate-700">{msg}</p>}
      {errors.length > 0 && (
        <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-red-700">
          {errors.map((er, i) => (
            <li key={i}>
              Row {er.row}: {er.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
