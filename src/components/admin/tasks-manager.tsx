"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Coins,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createTaskAction,
  deleteTaskAction,
  duplicateTaskAction,
  toggleTaskStatusAction,
  updateTaskAction,
} from "@/app/actions/admin";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { TaskStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { TaskRecord } from "@/lib/types";
import { formatCoins, formatDate } from "@/lib/utils";

export interface AdminTaskItem extends TaskRecord {
  completedCount: number;
  submissionCount: number;
}

export function TasksManager({ tasks }: { tasks: AdminTaskItem[] }) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminTaskItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePath, setImagePath] = useState("");

  // Add Task form state
  const [form, setForm] = useState(() => {
    const start = new Date();
    const end = new Date(start.getTime() + 30 * 86400000);
    return {
      title: "",
      shortDescription: "",
      instructions: "",
      category: "Feedback",
      taskUrl: "https://",
      coinReward: 25,
      proofType: "screenshot" as "screenshot" | "text" | "both",
      startsAt: start.toISOString().slice(0, 10),
      endsAt: end.toISOString().slice(0, 10),
      maxCompletions: 100,
      difficulty: "easy" as "easy" | "medium" | "hard",
      estMinutes: 5,
      isFeatured: false,
      status: "published" as "draft" | "published" | "unpublished",
    };
  });

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/tasks/image", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error || "Image upload failed");
        return;
      }
      setImagePath(data.url);
      toast.success("Task image uploaded");
    } finally {
      setUploadingImage(false);
    }
  };

  const openCreateModal = () => {
    const start = new Date();
    const end = new Date(start.getTime() + 30 * 86400000);
    setEditingTaskId(null);
    setImagePath("");
    setForm({
      title: "",
      shortDescription: "",
      instructions: "",
      category: "Feedback",
      taskUrl: "https://",
      coinReward: 25,
      proofType: "screenshot",
      startsAt: start.toISOString().slice(0, 10),
      endsAt: end.toISOString().slice(0, 10),
      maxCompletions: 100,
      difficulty: "easy",
      estMinutes: 5,
      isFeatured: false,
      status: "published",
    });
    setShowCreate(true);
  };

  const openEditModal = (task: AdminTaskItem) => {
    setEditingTaskId(task.id);
    setImagePath(task.imagePath || "");
    setForm({
      title: task.title,
      shortDescription: task.shortDescription,
      instructions: task.instructions.join("\n"),
      category: task.categoryName,
      taskUrl: task.taskUrl || "https://",
      coinReward: task.coinReward,
      proofType: task.proofType,
      startsAt: task.startsAt.slice(0, 10),
      endsAt: task.endsAt.slice(0, 10),
      maxCompletions: task.maxCompletions,
      difficulty: task.difficulty,
      estMinutes: task.estMinutes,
      isFeatured: task.isFeatured,
      status:
        task.status === "archived"
          ? "unpublished"
          : (task.status as "draft" | "published" | "unpublished"),
    });
    setShowCreate(true);
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId(editingTaskId || "create");
    const payload = {
      ...form,
      imagePath,
      taskUrl: form.taskUrl === "https://" ? "" : form.taskUrl,
    };
    const res = editingTaskId
      ? await updateTaskAction(editingTaskId, payload)
      : await createTaskAction(payload);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not save task");
      return;
    }
    toast.success(editingTaskId ? "Task updated" : "Task created");
    setShowCreate(false);
    setEditingTaskId(null);
    setImagePath("");
    router.refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await deleteTaskAction(deleteTarget.id);
    setBusyId(null);
    setDeleteTarget(null);
    if (!res.success) {
      toast.error(res.error || "Could not delete task");
      return;
    }
    if (res.archivedInstead) {
      toast.info("Task has submissions, so it was archived instead of deleted.");
    } else {
      toast.success("Task deleted");
    }
    router.refresh();
  };

  const handleStatus = async (
    taskId: string,
    status: "published" | "unpublished" | "archived"
  ) => {
    setBusyId(taskId);
    const res = await toggleTaskStatusAction({ taskId, status });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not update status");
      return;
    }
    toast.success(`Task ${status}`);
    router.refresh();
  };

  const handleDuplicate = async (taskId: string) => {
    setBusyId(taskId);
    const res = await duplicateTaskAction(taskId);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not duplicate task");
      return;
    }
    toast.success("Task duplicated as draft");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Add new tasks, publish or unpublish assignments, and track completion slots."
        actions={
          <Button variant="cta" onClick={openCreateModal}>
            <Plus aria-hidden="true" />
            Add task
          </Button>
        }
      />

      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          description="Create your first task so approved users can start earning coins."
          action={
            <Button variant="cta" onClick={openCreateModal}>
              <Plus aria-hidden="true" />
              Add task
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tasks.map((task) => (
            <Card key={task.id} className="flex flex-col justify-between p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{task.categoryName}</Badge>
                    <TaskStatusBadge status={task.status} />
                  </div>
                  <Badge variant="accent">
                    <Coins aria-hidden="true" />
                    {formatCoins(task.coinReward)}
                  </Badge>
                </div>

                <div>
                  <h2 className="text-[18px] font-bold text-ink">{task.title}</h2>
                  <p className="mt-1 text-[14px] text-muted-text">{task.shortDescription}</p>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-text">
                  <span>Proof: <strong className="text-ink capitalize">{task.proofType}</strong></span>
                  <span>
                    Slots:{" "}
                    <strong className="text-ink tabular-nums">
                      {task.completedCount}/{task.maxCompletions}
                    </strong>
                  </span>
                  <span>Ends: <strong className="text-ink">{formatDate(task.endsAt)}</strong></span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-border-subtle pt-4">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => openEditModal(task)}
                >
                  <Pencil aria-hidden="true" />
                  Edit
                </Button>
                {task.status !== "published" && task.status !== "archived" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={busyId === task.id}
                    onClick={() => handleStatus(task.id, "published")}
                  >
                    <Eye aria-hidden="true" />
                    Publish
                  </Button>
                )}
                {task.status === "published" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={busyId === task.id}
                    onClick={() => handleStatus(task.id, "unpublished")}
                  >
                    <EyeOff aria-hidden="true" />
                    Unpublish
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={busyId === task.id}
                  onClick={() => handleDuplicate(task.id)}
                >
                  <Copy aria-hidden="true" />
                  Duplicate
                </Button>
                {task.status !== "archived" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={busyId === task.id}
                    onClick={() => handleStatus(task.id, "archived")}
                  >
                    <Archive aria-hidden="true" />
                    Archive
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  isLoading={busyId === task.id}
                  onClick={() => setDeleteTarget(task)}
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Task Modal with Live Preview */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTaskId ? "Edit task" : "Add new task"}</DialogTitle>
            <DialogDescription>
              {editingTaskId
                ? "Update task details, reward, deadline, or image."
                : "Fill in the task details. Published tasks appear immediately for approved users."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateOrUpdate} className="grid gap-6 md:grid-cols-12">
            <div className="space-y-3.5 md:col-span-7">
              <div className="space-y-1.5">
                <Label htmlFor="task-title">Task title</Label>
                <Input
                  id="task-title"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Share feedback on our new page"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-image">Task image (optional)</Label>
                <label
                  htmlFor="task-image"
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-aegean/40 bg-aegean-tint/60 px-4 py-3 text-[14px] font-medium text-aegean hover:border-aegean hover:bg-aegean-tint"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  {uploadingImage
                    ? "Uploading image..."
                    : imagePath
                      ? "Change task image"
                      : "Add image"}
                </label>
                <input
                  id="task-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleImageUpload(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-desc">Short description</Label>
                <Textarea
                  id="task-desc"
                  required
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                  placeholder="Concise summary shown on the user task card..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-steps">Step-by-step instructions (one per line)</Label>
                <Textarea
                  id="task-steps"
                  required
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  placeholder={"Open the task link.\nComplete the action.\nUpload your proof."}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="task-cat">Category</Label>
                  <Input
                    id="task-cat"
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-reward">Coin reward</Label>
                  <Input
                    id="task-reward"
                    type="number"
                    min={1}
                    required
                    value={form.coinReward}
                    onChange={(e) => setForm({ ...form, coinReward: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="task-proof">Proof type</Label>
                  <select
                    id="task-proof"
                    value={form.proofType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        proofType: e.target.value as "screenshot" | "text" | "both",
                      })
                    }
                    className="h-11 w-full rounded-[10px] border border-border-subtle bg-surface px-3 text-[14px] text-ink"
                  >
                    <option value="screenshot">Screenshot</option>
                    <option value="text">Text answer</option>
                    <option value="both">Both</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-status">Initial status</Label>
                  <select
                    id="task-status"
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as "draft" | "published" | "unpublished",
                      })
                    }
                    className="h-11 w-full rounded-[10px] border border-border-subtle bg-surface px-3 text-[14px] text-ink"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="unpublished">Unpublished</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="task-start">Start date</Label>
                  <Input
                    id="task-start"
                    type="date"
                    required
                    value={form.startsAt}
                    onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-end">Deadline</Label>
                  <Input
                    id="task-end"
                    type="date"
                    required
                    value={form.endsAt}
                    onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="task-max">Max completions</Label>
                  <Input
                    id="task-max"
                    type="number"
                    min={1}
                    required
                    value={form.maxCompletions}
                    onChange={(e) =>
                      setForm({ ...form, maxCompletions: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-url">Task link (optional)</Label>
                  <Input
                    id="task-url"
                    type="url"
                    value={form.taskUrl}
                    onChange={(e) => setForm({ ...form, taskUrl: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>

            {/* Live card preview */}
            <div className="md:col-span-5">
              <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted-text">
                Live user card preview
              </p>
              <Card className="overflow-hidden p-0">
                {imagePath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imagePath}
                    alt="Task cover preview"
                    className="h-32 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-32 items-center justify-center bg-aegean text-ink">
                    <Coins className="h-10 w-10" aria-hidden="true" />
                  </div>
                )}
                <CardHeader className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="primary">{form.category || "Category"}</Badge>
                    <Badge variant="accent">+{form.coinReward || 0} coins</Badge>
                  </div>
                  <CardTitle className="mt-2 text-[17px]">
                    {form.title || "Your task title"}
                  </CardTitle>
                  <CardDescription className="line-clamp-3">
                    {form.shortDescription || "Short description appears here for approved users."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between border-t border-border-subtle px-4 py-3 text-[12px] text-muted-text">
                  <span className="capitalize">Proof: {form.proofType}</span>
                  <span>{form.maxCompletions} slots</span>
                </CardContent>
              </Card>
            </div>

            <DialogFooter className="md:col-span-12">
              <Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="cta" isLoading={busyId === (editingTaskId || "create")}>
                {editingTaskId ? "Save changes" : "Save task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete task?</DialogTitle>
            <DialogDescription>
              {deleteTarget && deleteTarget.submissionCount > 0
                ? `"${deleteTarget.title}" already has ${deleteTarget.submissionCount} submission(s), so it will be safely archived to protect wallet history.`
                : `Are you sure you want to permanently delete "${deleteTarget?.title}"? This action cannot be undone.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              isLoading={!!busyId}
              onClick={handleConfirmDelete}
            >
              <Trash2 aria-hidden="true" />
              {deleteTarget && deleteTarget.submissionCount > 0 ? "Archive task" : "Delete task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
