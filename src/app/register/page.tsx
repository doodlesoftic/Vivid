import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { RegisterForm } from "@/components/auth/register-form";
import { BrandLogo } from "@/components/shared/brand-logo";
import { FadeUp } from "@/components/shared/motion-primitives";
import { getSessionUser } from "@/lib/auth";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === "admin") redirect("/admin");
    if (user.status === "approved") redirect("/tasks");
    redirect("/pending");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8 sm:px-6 md:py-12">
      <FadeUp className="w-full max-w-[1000px]">
        <section className="grid w-full overflow-hidden rounded-[24px] border border-border-subtle bg-surface shadow-lifted md:grid-cols-12">
          <div className="relative flex flex-col justify-between gap-8 overflow-hidden bg-aegean p-8 text-ink sm:p-10 md:col-span-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -bottom-20 h-60 w-60 vivid-arch bg-scarlet/90"
            />
            <div className="relative z-10 space-y-6">
              <Link href="/">
                <BrandLogo tone="light" />
              </Link>
              <div className="space-y-3">
                <h1 className="text-[28px] font-black leading-[1.15] tracking-[-0.025em] text-ink">
                  Join Vivid &amp; start earning coins.
                </h1>
                <p className="text-[14px] leading-relaxed text-ink/80">
                  Create your member account in under a minute. Once approved by an admin, every
                  active task unlocks automatically.
                </p>
              </div>
              <ul className="space-y-3 text-[14px] font-medium text-ink">
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Fast account review &amp; real-time approval alert</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Easy tasks with clear instructions &amp; proof upload</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Secure wallet ledger backed by admin verification</span>
                </li>
              </ul>
            </div>
            <p className="relative z-10 text-[12px] font-medium text-ink/80">
              Already registered?{" "}
              <Link href="/" className="font-bold text-ink underline">
                Sign in instead
              </Link>
            </p>
          </div>

          <div className="p-8 sm:p-10 md:col-span-7">
            <div className="mx-auto max-w-[420px] space-y-5">
              <div className="space-y-1">
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-aegean-dark">
                  Get started
                </p>
                <h2 className="text-[24px] font-black tracking-[-0.02em] text-ink">
                  Create your account
                </h2>
              </div>
              <RegisterForm />
            </div>
          </div>
        </section>
      </FadeUp>
    </div>
  );
}
