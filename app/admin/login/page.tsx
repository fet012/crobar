import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { Logo } from "@/components/Logo";
import { currentStaff } from "@/lib/admin/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentStaff()) redirect("/admin");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col justify-center px-5 py-12">
      <Logo height={110} className="self-center" />
      <h1 className="mt-10 font-display text-h1 font-extrabold text-cream">Staff sign-in</h1>
      <LoginForm />
    </main>
  );
}
