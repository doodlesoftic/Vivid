import { redirect } from "next/navigation";
import { PendingStatusCard } from "@/components/auth/pending-status-card";
import { getSessionUser } from "@/lib/auth";

export default async function PendingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role === "admin") redirect("/admin");
  if (user.status === "approved") redirect("/home");

  return (
    <PendingStatusCard
      userId={user.id}
      fullName={user.fullName}
      status={user.status}
      reason={user.statusReason}
    />
  );
}
