"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Coins, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createTaskAction, updateTaskAction } from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface TaskFormInitialValues {
  id: string;
  title: string;
  shortDescription: string;
  instructions: string;
  category: string;
  taskUrl: string;
  coinReward: number;
  proofType: "screenshot" | "text" | "both";
  startsAt: string;
  endsAt: string;
  maxCompletions: number;
  difficulty: "easy" | "medium" | "hard";
  estMinutes: number;
  isFeatured: boolean;
  status: "draft" | "published" | "unpublished";
  imagePath: string;
}

function normalizeTaskUrl(raw: string): string {
  let clean = raw.trim();
  while (/^https?:\/\/https?:\/\//i.test(clean)) {
    clean = clean.replace(/^https?:\/\//i, "");
  }
  if (clean === "https://" || clean === "http://") return "";
  return clean;
}

export function TaskFormClient({
  initialTask,
}: {
  initialTask?: TaskFormInitialValues;
}) {
  const router = useRouter();
  const isEditing = Boolean(initialTask);

  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePath, setImagePath] = useState(initialTask?.imagePath || "");

  const [form, setForm] = useState(() => {
    if (initialTask) {
      return {
        title: initialTask.title,
        shortDescription: initialTask.shortDescription,
        instructions: initialTask.instructions,
        category: initialTask.category,
        taskUrl: normalizeTaskUrl(initialTask.taskUrl || ""),
        coinReward: initialTask.coinReward,
        proofType: initialTask.proofType,
        startsAt: initialTask.startsAt,
        endsAt: initialTask.endsAt,
        maxCompletions: initialTask.maxCompletions,
        difficulty: initialTask.difficulty,
        estMinutes: initialTask.estMinutes,
        isFeatured: initialTask.isFeatured,
        status: initialTask.status,
      };
    }

    const start = new Date();
    const end = new Date(start.getTime() + 30 * 86400000);
    return {
      title: "",
      shortDescription: "",
      instructions: "",
      category: "Feedback",
      taskUrl: "",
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        imagePath,
        taskUrl: normalizeTaskUrl(form.taskUrl),
      };

      const res = initialTask
        ? await updateTaskAction(initialTask.id, payload)
        : await createTaskAction(payload);

      if (!res.success) {
        toast.error(res.error || "Could not save task");
        return;
      }

      toast.success(isEditing ? "Task updated — live for users now" : "Task created");
      router.push("/admin/tasks");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.toLowerCase().includes("failed to find server action")) {
        toast.error("App was just updated. Please refresh this page and click Save again.");
      } else {
        toast.error(msg || "Could not save task. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row with back link */}
      <div className="space-y-2">
        <Link
          href="/admin/tasks"
          className="inline-flex items-center gap-1.5 rounded-[6px] text-[13px] font-medium text-aegean hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to tasks
        </Link>
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
          {isEditing ? "Edit task" : "Add new task"}
        </h1>
        <p className="text-[14px] text-muted-text">
          {isEditing
            ? "Update task details, reward, deadline, or image."
            : "Fill in the task details. Published tasks appear immediately for approved users."}
        </p>
      </div>

      {/* Main two-column page layout: Form + Sticky live card preview */}
      <form onSubmit={handleSubmit} className="grid items-start gap-6 lg:grid-cols-12">
        <Card className="p-5 sm:p-6 lg:col-span-8">
          <div className="space-y-5">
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
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="task-image"
                  className="flex flex-1 min-w-[200px] cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-aegean bg-aegean-tint/50 px-4 py-3 text-[14px] font-medium text-aegean hover:bg-aegean-tint"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  {uploadingImage
                    ? "Uploading image..."
                    : imagePath
                      ? "Change task image"
                      : "Add image"}
                </label>
                {imagePath && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setImagePath("")}
                    className="h-11 border-error-text/30 text-error-text hover:bg-error-tint"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Remove
                  </Button>
                )}
              </div>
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
                rows={3}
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
                rows={4}
                value={form.instructions}
                onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                placeholder={"Open the task link.\nComplete the action.\nUpload your proof."}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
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

            <div className="grid gap-4 sm:grid-cols-2">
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
                  className="h-11 w-full rounded-[10px] border border-border-subtle bg-surface px-3 text-[14px] text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                >
                  <option value="screenshot">Screenshot</option>
                  <option value="text">Text answer</option>
                  <option value="both">Both</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-status">
                  {isEditing ? "Status" : "Initial status"}
                </Label>
                <select
                  id="task-status"
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as "draft" | "published" | "unpublished",
                    })
                  }
                  className="h-11 w-full rounded-[10px] border border-border-subtle bg-surface px-3 text-[14px] text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="unpublished">Unpublished</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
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

            <div className="grid gap-4 sm:grid-cols-2">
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
                  onChange={(e) =>
                    setForm({ ...form, taskUrl: normalizeTaskUrl(e.target.value) })
                  }
                  placeholder="https://example.com"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-5">
              <Button asChild variant="secondary">
                <Link href="/admin/tasks">Cancel</Link>
              </Button>
              <Button type="submit" variant="cta" isLoading={saving}>
                {isEditing ? "Save changes" : "Save task"}
              </Button>
            </div>
          </div>
        </Card>

        {/* Sticky Live User Card Preview */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4">
          <p className="mb-2.5 text-[12px] font-semibold uppercase tracking-wide text-muted-text">
            Live user card preview
          </p>
          <Card className="overflow-hidden p-0">
            {imagePath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imagePath}
                alt="Task cover preview"
                className="h-40 w-full object-cover"
              />
            ) : (
              <div className="flex h-40 items-center justify-center bg-aegean text-white">
                <Coins className="h-10 w-10" aria-hidden="true" />
              </div>
            )}
            <CardHeader className="p-5">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="neutral">{form.category || "Category"}</Badge>
                <Badge variant="accent">+{form.coinReward || 0} coins</Badge>
              </div>
              <CardTitle className="mt-2.5 text-[18px]">
                {form.title || "Your task title"}
              </CardTitle>
              <CardDescription className="line-clamp-3">
                {form.shortDescription || "Short description appears here for approved users."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between border-t border-border-subtle px-5 py-3.5 text-[13px] text-muted-text">
              <span className="capitalize">Proof: {form.proofType}</span>
              <span className="tabular-nums">{form.maxCompletions} slots</span>
            </CardContent>
          </Card>
        </aside>
      </form>
    </div>
  );
}
