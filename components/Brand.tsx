"use client";
import { useState } from "react";

// Place your logo image at public/logo.png (or update this path if using .svg / .webp).
export const LOGO_SRC = "/logo.png";

export default function Brand({
  size = "md",
  centered = false,
}: {
  size?: "sm" | "md" | "lg";
  centered?: boolean;
}) {
  const [missing, setMissing] = useState(false);
  const imgSize = size === "lg" ? "h-10" : size === "sm" ? "h-7" : "h-8";
  const textSize = size === "lg" ? "text-xl" : "text-lg";

  return (
    <div className={`flex items-center gap-2.5 ${centered ? "justify-center" : ""}`}>
      {!missing && (
        <img
          src={LOGO_SRC}
          alt="ICT Portal"
          onError={() => setMissing(true)}
          className={`${imgSize} w-auto shrink-0 object-contain`}
        />
      )}
      <span className={`${textSize} font-bold text-accent-dark`}>ICT Portal</span>
    </div>
  );
}
