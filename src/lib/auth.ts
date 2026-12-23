import { cache } from "react";
import { redirect } from "next/navigation";
import type { AccountStatus, UserRole } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export interface PublicProfile {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  upiId: string | null;
  role: UserRole;
  status: AccountStatus;
  statusReason: string | null;
  createdAt: string;
  balance: number;
}

// Memoized per server request so layout + page share a single Supabase lookup
export const getSessionUser = cache(async (): Promise<PublicProfile | null> => {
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
    .select("id, full_name, phone, email, upi_id, role, status, status_reason, created_at")
    .eq("id", user.id)
    .single();

  if (!profile) return null;

  return {
    id: profile.id,
    fullName: profile.full_name,
    phone: profile.phone,
    email: profile.email,
    upiId: profile.upi_id ?? null,
    role: profile.role as UserRole,
    status: profile.status as AccountStatus,
    statusReason: profile.status_reason,
    createdAt: profile.created_at,
    balance: 0,
  };
});

export const requireApprovedUser = cache(async (): Promise<PublicProfile> => {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role === "admin") redirect("/admin");
  if (user.status !== "approved") redirect("/pending");
  return user;
});

export const requireAdminUser = cache(async (): Promise<PublicProfile> => {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/admin/login");
  return user;
});
