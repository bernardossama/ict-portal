import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

export default async function Login() {
  if ((await auth())?.user) redirect("/");
  return (
    <div className="mx-auto mt-16 max-w-sm space-y-4 px-4 text-center">
      <div className="text-lg font-bold text-accent-dark">ICT Portal</div>
      <h1 className="text-2xl font-bold">Sign in</h1>
      <p className="text-slate-600">Use your Google account. New here? You'll choose teacher or student on the next step.</p>
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button className="btn w-full py-3">Continue with Google</button>
      </form>
    </div>
  );
}
