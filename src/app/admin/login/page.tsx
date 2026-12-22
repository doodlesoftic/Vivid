import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminLoginForm } from "@/components/auth/admin-login-form";
import { ArchFrame } from "@/components/shared/arch-frame";
import { BrandLogo } from "@/components/shared/brand-logo";
import { getSessionUser } from "@/lib/auth";

export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user?.role === "admin") redirect("/admin");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="mb-6">
        <BrandLogo />
      </div>
      <ArchFrame variant="surface" className="w-full max-w-md px-6 pt-10 pb-8 sm:px-8">
        <div className="mb-6 space-y-1.5 text-center">
          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-aegean">
            Restricted Portal
          </p>
          <h1 className="type-page-title">Admin Login</h1>
          <p className="text-[14px] text-muted-text">
            Manage users, publish tasks, and verify task completions.
          </p>
        </div>

        <AdminLoginForm />

        <div className="mt-5 rounded-[10px] bg-linen-subtle/70 px-3.5 py-2.5 text-center text-[13px] text-muted-text">
          Demo admin: <strong className="text-ink">admin@vivid.app</strong> /{" "}
          <strong className="text-ink">Admin123!</strong>
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] text-muted-text hover:text-aegean"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to homepage
          </Link>
        </div>
      </ArchFrame>
    </div>
  );
}
