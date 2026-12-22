import { redirect } from "next/navigation";
import type { AccountStatus, UserRole } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export interface PublicProfile {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  statusReason: string | null;
  createdAt: string;
  balance: number;
}

export async function getSessionUser(): Promise<PublicProfile | null> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, phone, email, role, status, status_reason, created_at")
    .eq("id", user.id)
    .single();

  if (!profile) return null;

  const { data: txns } = await supabase
    .from("wallet_transactions")
    .select("amount")
    .eq("user_id", profile.id);

  const balance = (txns ?? []).reduce((sum, row) => sum + Number(row.amount || 0), 0);

  return {
    id: profile.id,
    fullName: profile.full_name,
    phone: profile.phone,
    email: profile.email,
    role: profile.role as UserRole,
    status: profile.status as AccountStatus,
    statusReason: profile.status_reason,
    createdAt: profile.created_at,
    balance,
  };
}

export async function requireApprovedUser(): Promise<PublicProfile> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role === "admin") redirect("/admin");
  if (user.status !== "approved") redirect("/pending");
  return user;
}

export async function requireAdminUser(): Promise<PublicProfile> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/admin/login");
  return user;
}
