import { TaskFormClient } from "@/components/admin/task-form-client";
import { requireAdminUser } from "@/lib/auth";

export default async function NewTaskPage() {
  await requireAdminUser();
  return <TaskFormClient />;
}
