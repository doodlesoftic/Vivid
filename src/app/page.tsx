import Link from "next/link";
import { ArrowRight, CheckCircle2, Coins, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { UserLoginForm } from "@/components/auth/user-login-form";
import { BrandLogo } from "@/components/shared/brand-logo";
import { FadeUp } from "@/components/shared/motion-primitives";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8 sm:px-6 md:py-12">
      <FadeUp className="w-full max-w-[1080px]">
        <section
          aria-label="About Vivid and User Login"
          className="grid w-full overflow-hidden rounded-[24px] border border-border-subtle bg-surface shadow-lifted md:grid-cols-12"
        >
          {/* Left: Bold Mediterranean showcase block */}
          <div className="relative flex flex-col justify-between gap-10 overflow-hidden bg-aegean p-8 text-linen sm:p-10 lg:p-12 md:col-span-7">
            {/* Subtle decorative arch silhouettes */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 vivid-arch bg-surface/8"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-10 right-10 h-16 w-16 rounded-full bg-scarlet/90"
            />

            <div className="relative z-10 space-y-7">
              <div className="flex items-center justify-between gap-3">
                <BrandLogo tone="light" />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/15 px-3 py-1 text-[12px] font-medium text-linen">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Task &amp; Reward Portal
                </span>
              </div>

              <div className="space-y-4">
                <h1 className="text-[30px] font-black leading-[1.1] tracking-[-0.03em] text-linen sm:text-[38px] lg:text-[42px]">
                  Complete tasks.
                  <br />
                  Earn real coins.
                </h1>
                <p className="max-w-md text-[15px] leading-[1.65] text-linen/90">
                  Vivid connects verified members with curated tasks. Finish the steps, upload clear
                  proof, and earn coins straight into your wallet once approved.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-[16px] bg-surface/12 p-4">
                  <CheckCircle2 className="h-5 w-5 text-linen" aria-hidden="true" />
                  <p className="mt-2.5 text-[14px] font-bold text-linen">Pick a task</p>
                  <p className="mt-0.5 text-[12px] text-linen/80">Clear steps &amp; deadlines</p>
                </div>
                <div className="rounded-[16px] bg-surface/12 p-4">
                  <ShieldCheck className="h-5 w-5 text-linen" aria-hidden="true" />
                  <p className="mt-2.5 text-[14px] font-bold text-linen">Verified proof</p>
                  <p className="mt-0.5 text-[12px] text-linen/80">Reviewed by admin</p>
                </div>
                <div className="rounded-[16px] bg-surface/12 p-4">
                  <Coins className="h-5 w-5 text-linen" aria-hidden="true" />
                  <p className="mt-2.5 text-[14px] font-bold text-linen">Earn coins</p>
                  <p className="mt-0.5 text-[12px] text-linen/80">Live wallet balance</p>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-4 text-[13px] text-linen/85">
              <span>Admin-verified accounts</span>
              <span aria-hidden="true">•</span>
              <span>Real-time notifications</span>
              <span aria-hidden="true">•</span>
              <span>Transparent coin ledger</span>
            </div>
          </div>

          {/* Right: Clean User Login card */}
          <div className="flex flex-col justify-center bg-surface p-8 sm:p-10 lg:p-12 md:col-span-5">
            <div className="mx-auto w-full max-w-[360px] space-y-6">
              <div className="space-y-1.5">
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-aegean">
                  Welcome back
                </p>
                <h2 className="text-[26px] font-black leading-tight tracking-[-0.025em] text-ink">
                  Sign in to Vivid
                </h2>
                <p className="text-[14px] leading-relaxed text-muted-text">
                  Enter your email and password to access your tasks and coin wallet.
                </p>
              </div>

              {user && (
                <div className="space-y-3 rounded-[14px] border border-aegean/25 bg-aegean-tint p-4 text-[14px]">
                  <p className="text-ink">
                    Signed in as <strong>{user.fullName}</strong>.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="primary">
                      <Link
                        href={
                          user.role === "admin"
                            ? "/admin"
                            : user.status === "approved"
                              ? "/tasks"
                              : "/pending"
                        }
                      >
                        Open {user.role === "admin" ? "Admin Portal" : "Dashboard"}
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                    <form action={logoutAction}>
                      <Button type="submit" size="sm" variant="secondary">
                        <LogOut aria-hidden="true" />
                        Log out
                      </Button>
                    </form>
                  </div>
                </div>
              )}

              <UserLoginForm />
            </div>
          </div>
        </section>
      </FadeUp>
    </div>
  );
}
