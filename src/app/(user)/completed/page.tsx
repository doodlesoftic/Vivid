import { redirect } from "next/navigation";

export default function CompletedTasksRedirectPage() {
  redirect("/my-tasks?tab=completed");
}
