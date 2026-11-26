"use client";
import Link from "next/link";

export default function StudentFilters({
  groups,
  q,
  group,
  status,
  sort,
}: {
  groups: { id: string; name: string }[];
  q: string;
  group: string;
  status: string;
  sort: string;
}) {
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  return (
    <form method="get" className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
      <label className="text-sm">
        Search
        <input name="q" defaultValue={q} className="input mt-1" placeholder="Name, email or username" />
      </label>
      <label className="text-sm">
        Group
        <select name="group" defaultValue={group} onChange={submit} className="input mt-1">
          <option value="">All groups</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Show
        <select name="status" defaultValue={status} onChange={submit} className="input mt-1">
          <option value="">All students</option>
          <option value="low">Struggling (average under 50%)</option>
          <option value="none">Not started yet</option>
          <option value="done">Completed everything</option>
        </select>
      </label>
      <label className="text-sm">
        Sort by
        <select name="sort" defaultValue={sort} onChange={submit} className="input mt-1">
          <option value="name">Name A to Z</option>
          <option value="name-desc">Name Z to A</option>
          <option value="avg-desc">Highest average</option>
          <option value="avg-asc">Lowest average</option>
          <option value="completed-desc">Most completed</option>
          <option value="active">Recently active</option>
          <option value="joined">Recently joined</option>
        </select>
      </label>
      <div className="flex gap-2">
        <button className="btn">Apply</button>
        <Link href="/teacher/students" className="btn-secondary">
          Clear
        </Link>
      </div>
    </form>
  );
}
