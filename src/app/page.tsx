import Link from "next/link";
import { ArrowRight, CheckCircle2, Coins, LogOut, ShieldCheck } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { BrandLogo } from "@/components/shared/brand-logo";
import { UserLoginForm } from "@/components/auth/user-login-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background">
      <main className="mx-auto flex w-full max-w-[1080px] flex-1 items-center px-4 py-10 sm:px-6 md:py-16">
        <section
          aria-label="About Vivid and User Login"
          className="grid w-full items-stretch gap-8 overflow-hidden rounded-[16px] border border-border-subtle bg-surface shadow-lifted md:grid-cols-12"
        >
          {/* Left: About the project */}
          <div className="flex flex-col justify-between gap-8 bg-aegean p-8 text-linen md:col-span-7 md:p-10">
            <div className="space-y-6">
              <BrandLogo tone="light" />
              <div className="space-y-3">
                <h1 className="text-[28px] font-black leading-[1.12] tracking-[-0.02em] text-linen sm:text-[36px]">
                  Complete verified tasks. Earn coins in your wallet.
                </h1>
                <p className="max-w-xl text-[15px] leading-relaxed text-linen/90">
                  Vivid is a task and reward platform connecting approved members with curated
                  assignments. Finish a task, submit proof, and receive coins as soon as an admin
                  verifies your work.
                </p>
              </div>

              <ul className="space-y-3 pt-2 text-[14px] text-linen/95">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-linen" aria-hidden="true" />
                  <span>Browse active tasks with clear steps, rewards, and deadlines.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-linen" aria-hidden="true" />
                  <span>Every account and proof submission is reviewed by an admin.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Coins className="mt-0.5 h-4 w-4 shrink-0 text-linen" aria-hidden="true" />
                  <span>Track completed tasks, rejected tasks, and your coin wallet in one place.</span>
                </li>
              </ul>
            </div>

            <div className="vivid-arch border border-surface/20 bg-surface/10 px-5 py-4 text-[13px] text-linen/90">
              <p className="font-bold text-linen">Demo user account</p>
              <p className="mt-0.5">
                Email: <span className="font-medium">aarav@vivid.app</span> · Password:{" "}
                <span className="font-medium">Vivid123!</span>
              </p>
            </div>
          </div>

          {/* Right: User login */}
          <div className="flex flex-col justify-center p-8 md:col-span-5 md:p-10">
            <Card className="border-0 bg-transparent p-0 shadow-none">
              <div className="mb-6 space-y-1.5">
                <h2 className="type-section-title">User Login</h2>
                <p className="text-[14px] text-muted-text">
                  Sign in with your Vivid account to view tasks and your wallet.
                </p>
              </div>

              {user && (
                <div className="mb-5 space-y-3 rounded-[12px] border border-aegean/30 bg-aegean-tint p-4 text-[14px]">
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
            </Card>
          </div>
        </section>
      </main>

      {/* Light footer with Admin Login link */}
      <footer className="pb-6 text-center">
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
