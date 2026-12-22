import Link from "next/link";
import { ArrowRight, CheckCircle2, Coins, LogOut, ShieldCheck } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { BrandLogo } from "@/components/shared/brand-logo";
import { UserLoginForm } from "@/components/auth/user-login-form";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto flex w-full max-w-[1040px] flex-1 items-center justify-center px-4 py-8 sm:px-6 md:py-14">
        <section
          aria-label="About Vivid and User Login"
          className="grid w-full overflow-hidden rounded-[20px] border border-border-subtle bg-surface shadow-lifted md:grid-cols-12"
        >
          {/* Left: About the project */}
          <div className="flex flex-col justify-between gap-10 bg-aegean p-8 text-linen sm:p-10 lg:p-12 md:col-span-7">
            <div className="space-y-7">
              <BrandLogo tone="light" />
              <div className="space-y-4">
                <h1 className="text-[28px] font-black leading-[1.15] tracking-[-0.02em] text-linen sm:text-[34px] lg:text-[38px]">
                  Complete verified tasks. Earn coins in your wallet.
                </h1>
                <p className="max-w-lg text-[15px] leading-[1.65] text-linen/90">
                  Vivid is a task and reward platform connecting approved members with curated
                  assignments. Finish a task, submit proof, and receive coins as soon as an admin
                  verifies your work.
                </p>
              </div>

              <ul className="space-y-3.5 text-[14px] leading-snug text-linen/95">
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-linen" aria-hidden="true" />
                  <span>Browse active tasks with clear steps, rewards, and deadlines.</span>
                </li>
                <li className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-linen" aria-hidden="true" />
                  <span>Every account and proof submission is reviewed by an admin.</span>
                </li>
                <li className="flex items-start gap-3">
                  <Coins className="mt-0.5 h-4 w-4 shrink-0 text-linen" aria-hidden="true" />
                  <span>Track completed tasks, rejected tasks, and your coin wallet in one place.</span>
                </li>
              </ul>
            </div>

            <div className="rounded-[14px] border border-surface/25 bg-surface/12 px-5 py-4 text-[13px] leading-relaxed text-linen/90">
              <p className="font-bold text-linen">Demo user account</p>
              <p className="mt-1">
                Email: <span className="font-medium text-linen">aarav@vivid.app</span> · Password:{" "}
                <span className="font-medium text-linen">Vivid123!</span>
              </p>
            </div>
          </div>

          {/* Right: User login */}
          <div className="flex flex-col justify-center bg-surface p-8 sm:p-10 lg:p-12 md:col-span-5">
            <div className="mx-auto w-full max-w-[360px] space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-[24px] font-black leading-tight tracking-[-0.02em] text-ink">
                  User Login
                </h2>
                <p className="text-[14px] leading-relaxed text-muted-text">
                  Sign in with your Vivid account to view tasks and your wallet.
                </p>
              </div>

              {user && (
                <div className="space-y-3 rounded-[12px] border border-aegean/25 bg-aegean-tint p-4 text-[14px]">
                  <p className="text-ink">
                    Signed in as <strong>{user.fullName}</strong> ({user.role}).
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
                        Go to {user.role === "admin" ? "Admin Portal" : "My Portal"}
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
      </main>

      {/* Light footer with Admin Login link */}
      <footer className="py-6 text-center">
        <Link
          href="/admin/login"
          className="text-[13px] font-normal text-muted-text/80 transition-colors hover:text-aegean hover:underline"
        >
          Admin login
        </Link>
      </footer>
    </div>
  );
}
