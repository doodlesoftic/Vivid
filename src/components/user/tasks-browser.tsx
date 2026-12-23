"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Clock, Coins, Search } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StaggerGrid, StaggerItem } from "@/components/shared/motion-primitives";
import { PageHeader } from "@/components/shared/page-header";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SubmissionStatus } from "@/lib/constants";
import { formatCoins, formatDate } from "@/lib/utils";

export interface UserTaskCardItem {
  id: string;
  title: string;
  imagePath: string;
  shortDescription: string;
  categoryName: string;
  coinReward: number;
  endsAt: string;
  slotsLeft: number;
  proofType: string;
  myStatus: SubmissionStatus | null;
}

export function TasksBrowser({
  tasks,
  categories,
}: {
  tasks: UserTaskCardItem[];
  categories: string[];
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "highest" | "ending">("newest");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      const matchesCat = category === "all" || t.categoryName === category;
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    if (sortBy === "highest") {
      return [...list].sort((a, b) => b.coinReward - a.coinReward);
    }
    if (sortBy === "ending") {
      return [...list].sort(
        (a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime()
      );
    }
    return list;
  }, [tasks, search, category, sortBy]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Choose a published task, complete the steps, and submit proof to earn coins."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-text"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="pl-10"
              aria-label="Search tasks"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3.5 text-[14px] text-ink"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "newest" | "highest" | "ending")}
            aria-label="Sort tasks"
            className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3.5 text-[14px] text-ink"
          >
            <option value="newest">Newest</option>
            <option value="highest">Highest coins</option>
            <option value="ending">Ending soon</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No tasks found"
          description="Check back soon for new published tasks or clear your filters."
        />
      ) : (
        <StaggerGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((task) => (
            <StaggerItem key={task.id} className="flex">
              <Card className="vivid-card-interactive flex w-full flex-col overflow-hidden p-0">
                <div className="relative overflow-hidden border-b border-border-subtle bg-linen-subtle/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={task.imagePath}
                    alt={task.title}
                    className="h-44 w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                  />
                  <div className="absolute top-3 right-3">
                    <Badge variant="accent" className="shadow-soft">
                      <Coins aria-hidden="true" />
                      +{formatCoins(task.coinReward)}
                    </Badge>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="primary">{task.categoryName}</Badge>
                    <span className="text-[12px] font-medium text-muted-text tabular-nums">
                      {task.slotsLeft} slots left
                    </span>
                  </div>

                  <h2 className="mt-3 text-[18px] font-bold leading-snug tracking-[-0.015em] text-ink">
                    {task.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 flex-1 text-[14px] leading-relaxed text-muted-text">
                    {task.shortDescription}
                  </p>

                  <div className="mt-4 flex items-center gap-1.5 text-[12px] text-muted-text">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Ends {formatDate(task.endsAt)}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle pt-4">
                    {task.myStatus ? (
                      <SubmissionStatusBadge status={task.myStatus} />
                    ) : (
                      <span className="text-[12px] capitalize text-muted-text">
                        Proof: {task.proofType}
                      </span>
                    )}
                    <Button asChild size="sm" variant={task.myStatus ? "secondary" : "primary"}>
                      <Link href={`/tasks/${task.id}`}>
                        {task.myStatus === "in_progress"
                          ? "Submit proof"
                          : task.myStatus === "rejected"
                            ? "Resubmit"
                            : task.myStatus
                              ? "View task"
                              : "Open task"}
                      </Link>
                    </Button>
                  </div>
                </div>
              </Card>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
