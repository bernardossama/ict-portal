import { redirect } from "next/navigation";
import OnboardingForm from "@/components/OnboardingForm";
import { requireUser } from "@/lib/session";

export default async function Onboarding({ searchParams }: { searchParams: { error?: string } }) {
  const user = await requireUser();
  if (user.role) redirect("/");
  return (
    <div className="mx-auto mt-10 max-w-sm space-y-4 px-4">
      <div className="text-lg font-bold text-accent-dark">ICT Portal</div>
      <h1 className="text-2xl font-bold">Welcome{user.name ? `, ${user.name.split(" ")[0]}` : ""}</h1>
      <p className="text-slate-600">Tell us who you are. Students need the group code.</p>
      <OnboardingForm error={searchParams.error} />
    </div>
  );
}
