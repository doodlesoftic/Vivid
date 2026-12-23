import { ProfileClient } from "@/components/user/profile-client";
import { requireApprovedUser } from "@/lib/auth";

export default async function UserProfilePage() {
  const user = await requireApprovedUser();
  return <ProfileClient user={user} />;
}
