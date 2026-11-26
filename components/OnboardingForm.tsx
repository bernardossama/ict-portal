"use client";
import { useState } from "react";
import { completeOnboarding } from "@/app/actions";

export default function OnboardingForm({ error }: { error?: string }) {
  const [teacher, setTeacher] = useState(false);
  return (
    <form action={completeOnboarding} className="card space-y-4">
      <label className="flex items-center gap-2">
        <input type="checkbox" name="teacher" checked={teacher} onChange={(e) => setTeacher(e.target.checked)} />
        I am a teacher
      </label>

      {teacher ? (
        <label className="block text-sm">
          Teacher access code
          <input name="teacherCode" type="password" className="input mt-1" required />
        </label>
      ) : (
        <label className="block text-sm">
          Group code from your teacher
          <input name="groupCode" className="input mt-1 uppercase tracking-widest" maxLength={6} required />
        </label>
      )}

      {error === "teacher" && <p className="text-sm text-red-700">That teacher code is not correct.</p>}
      {error === "group" && <p className="text-sm text-red-700">No group has that code. Check it with your teacher and try again.</p>}
      <button className="btn w-full">Continue</button>
    </form>
  );
}
