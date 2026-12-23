import { AuthShell } from "@/components/auth/auth-shell";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();
  return <AuthShell initialMode="signin" currentUser={user} />;
}
