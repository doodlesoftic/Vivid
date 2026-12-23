import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AdminLoginForm } from "@/components/auth/admin-login-form";
import { BrandLogo } from "@/components/shared/brand-logo";
import { FadeUp } from "@/components/shared/motion-primitives";
import { getSessionUser } from "@/lib/auth";

export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user?.role === "admin") redirect("/admin");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <FadeUp className="w-full max-w-[440px]">
        <div className="mb-7 flex justify-center">
          <BrandLogo />
        </div>
        <div className="overflow-hidden rounded-[24px] border border-border-subtle bg-surface shadow-lifted">
          <div className="flex items-center justify-between bg-aegean px-7 py-5 text-white">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/80">
                Restricted Console
              </p>
              <h1 className="mt-0.5 text-[22px] font-black tracking-[-0.02em] text-white">
                Admin Sign In
              </h1>
            </div>
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] bg-scarlet text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="p-7 sm:p-8">
            <p className="mb-6 text-[14px] text-muted-text">
              Manage users, publish tasks, review proof screenshots, and track live alerts.
            </p>
            <AdminLoginForm />

            <div className="mt-6 border-t border-border-subtle pt-5 text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-text transition-colors hover:text-aegean-dark"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to user sign in
              </Link>
            </div>
          </div>
        </div>
      </FadeUp>
    </div>
  );
}
