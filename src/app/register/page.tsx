import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { getSessionUser } from "@/lib/auth";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === "admin") redirect("/admin");
    if (user.status === "approved") redirect("/tasks");
    redirect("/pending");
  }

  return <AuthShell initialMode="signup" currentUser={null} />;
}
