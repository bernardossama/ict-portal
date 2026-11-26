"use client";
import { useEffect, useState } from "react";

// Dates are stored in UTC; show them in the visitor's own time zone.
export default function LocalTime({ iso }: { iso: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }));
  }, [iso]);
  return <span>{text || "…"}</span>;
}
