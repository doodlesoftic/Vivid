import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ArchFrame } from "@/components/shared/arch-frame";
import { RegisterForm } from "@/components/auth/register-form";
import { getSessionUser } from "@/lib/auth";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === "admin") redirect("/admin");
    if (user.status === "approved") redirect("/tasks");
    redirect("/pending");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="mb-6">
        <Link href="/">
          <BrandLogo />
        </Link>
      </div>
      <ArchFrame variant="surface" className="w-full max-w-md px-6 pt-10 pb-8 sm:px-8">
        <div className="mb-6 space-y-1 text-center">
          <h1 className="type-page-title">Create account</h1>
          <p className="text-[14px] text-muted-text">
            New accounts wait for admin approval before accessing tasks.
          </p>
        </div>
        <RegisterForm />
      </ArchFrame>
    </div>
  );
}
