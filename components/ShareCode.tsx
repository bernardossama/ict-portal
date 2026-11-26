"use client";
import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

export default function ShareCode({ code, groupName }: { code: string; groupName: string }) {
  const [done, setDone] = useState("");
  const flash = (k: string) => {
    setDone(k);
    setTimeout(() => setDone(""), 2000);
  };
  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      flash(key);
    } catch {}
  }
  async function share() {
    const text = `Join my group "${groupName}" on ICT Portal.\n1. Open ${window.location.origin}\n2. Sign in with Google and enter this group code: ${code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join my group", text });
      } catch {}
      return;
    }
    copy(text, "invite");
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded bg-accent-soft px-2 py-1 font-mono text-sm font-bold tracking-widest text-accent-dark">{code}</span>
      <button type="button" className="btn-secondary gap-1 px-3 py-1.5" onClick={() => copy(code, "code")}>
        {done === "code" ? <Check size={16} /> : <Copy size={16} />} {done === "code" ? "Copied" : "Copy code"}
      </button>
      <button type="button" className="btn-secondary gap-1 px-3 py-1.5" onClick={share}>
        {done === "invite" ? <Check size={16} /> : <Share2 size={16} />} {done === "invite" ? "Invite copied" : "Share invite"}
      </button>
      <span className="sr-only" aria-live="polite">
        {done && "Copied"}
      </span>
    </div>
  );
}
