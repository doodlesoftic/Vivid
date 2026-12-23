import { redirect } from "next/navigation";

export default function RejectedTasksRedirectPage() {
  redirect("/my-tasks?tab=rejected");
}
