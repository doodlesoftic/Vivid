"use client";

import { useState } from "react";
import { CheckCircle2, Coins, Layers, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ArchFrame } from "@/components/shared/arch-frame";
import { CoinCounter } from "@/components/shared/coin-counter";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { PortalShell } from "@/components/shared/portal-shell";
import { StatCard } from "@/components/shared/stat-card";
import {
  AccountStatusBadge,
  SubmissionStatusBadge,
  TaskStatusBadge,
} from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { USER_NAV_ITEMS } from "@/lib/constants";

export function DesignShowcase() {
  const [coins, setCoins] = useState(250);
  const [page, setPage] = useState(1);
  const [sampleError, setSampleError] = useState(false);

  return (
    <PortalShell
      items={USER_NAV_ITEMS}
      portalLabel="Phase 1 Preview"
      userName="Design System"
      userMeta="Tokens & Shared Components"
      unreadCount={3}
    >
      <PageHeader
        title="Vivid Design System"
        description="Phase 1 foundation: design tokens, Roboto typography, responsive portal shell, and reusable components."
        actions={
          <Button
            variant="cta"
            onClick={() => {
              setCoins((c) => c + 25);
              toast.success("Added 25 preview coins");
            }}
          >
            <Plus aria-hidden="true" />
            Credit 25 coins
          </Button>
        }
      />

      <div className="space-y-6">
        {/* Stat cards & Coin counter */}
        <section aria-labelledby="stats-heading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <h2 id="stats-heading" className="sr-only">
            Wallet and Stat Previews
          </h2>
          <Card className="flex flex-col justify-between gap-4 border-aegean bg-aegean p-6 text-linen sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-linen/90">Coin balance preview</span>
              <Badge variant="accent">
                <Coins aria-hidden="true" />
                Live counter
              </Badge>
            </div>
            <CoinCounter value={coins} className="text-linen" />
            <p className="text-[13px] text-linen/80">
              Tabular Roboto 900 figures with 240ms count-up animation (respects reduced motion).
            </p>
          </Card>

          <StatCard
            label="Completed tasks"
            value={14}
            helperText="Approved by admin"
            tone="success"
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
          <StatCard
            label="Open tasks"
            value={6}
            helperText="Ready to start"
            icon={<Layers className="h-5 w-5" />}
          />
        </section>

        {/* Colour tokens */}
        <Card>
          <CardHeader>
            <CardTitle>Colour Tokens</CardTitle>
            <CardDescription>
              Defined as CSS variables and Tailwind theme tokens. No hard-coded hex values in
              components, no gradients.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {[
                { name: "Aegean Sky", token: "bg-aegean", text: "text-linen" },
                { name: "Sandy Linen", token: "bg-linen border border-border-subtle", text: "text-ink" },
                { name: "Accent Red", token: "bg-scarlet", text: "text-linen" },
                { name: "Surface", token: "bg-surface border border-border-subtle", text: "text-ink" },
                { name: "Ink", token: "bg-ink", text: "text-linen" },
                { name: "Muted", token: "bg-muted-text", text: "text-linen" },
                { name: "Success", token: "bg-success", text: "text-linen" },
              ].map((swatch) => (
                <div key={swatch.name} className="space-y-2">
                  <div
                    className={`flex h-16 items-end rounded-[10px] p-2.5 text-[12px] font-bold ${swatch.token} ${swatch.text}`}
                  >
                    {swatch.name}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Buttons, Inputs, Badges */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Buttons &amp; Dialog</CardTitle>
              <CardDescription>
                Primary blue, call-to-action red, secondary blue outline, destructive red outline
                with icon.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap gap-3">
                <Button variant="primary">Primary blue</Button>
                <Button variant="cta">Call to action</Button>
                <Button variant="secondary">Secondary outline</Button>
                <Button variant="destructive">
                  <Trash2 aria-hidden="true" />
                  Delete / Reject
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="secondary" size="sm">
                      Open accessible dialog
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Focus-trapped dialog</DialogTitle>
                      <DialogDescription>
                        Press Escape or click Cancel to close. Focus stays trapped inside while open.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button variant="secondary">Cancel</Button>
                      </DialogClose>
                      <DialogClose asChild>
                        <Button variant="primary">Confirm</Button>
                      </DialogClose>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSampleError((v) => !v)}
                >
                  {sampleError ? "Clear sample error" : "Preview error state"}
                </Button>
              </div>

              <div className="space-y-2 pt-2">
                <Label htmlFor="demo-email">Labelled input</Label>
                <Input
                  id="demo-email"
                  type="email"
                  placeholder="name@example.com"
                  hasError={sampleError}
                />
                {sampleError && (
                  <p role="alert" className="text-[13px] font-medium text-scarlet">
                    Please enter a valid email address.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status Badges &amp; Arch</CardTitle>
              <CardDescription>
                Every state pairs colour with an icon and text label for accessibility.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <AccountStatusBadge status="approved" />
                <AccountStatusBadge status="pending" />
                <AccountStatusBadge status="rejected" />
                <AccountStatusBadge status="blocked" />
              </div>
              <div className="flex flex-wrap gap-2">
                <SubmissionStatusBadge status="completed" />
                <SubmissionStatusBadge status="under_review" />
                <SubmissionStatusBadge status="in_progress" />
                <SubmissionStatusBadge status="rejected" />
              </div>
              <div className="flex flex-wrap gap-2">
                <TaskStatusBadge status="published" />
                <TaskStatusBadge status="draft" />
                <TaskStatusBadge status="unpublished" />
                <TaskStatusBadge status="archived" />
              </div>
              <ArchFrame variant="linen" className="flex items-center gap-3 py-5">
                <Sparkles className="h-5 w-5 shrink-0 text-aegean" aria-hidden="true" />
                <p className="text-[14px] text-ink">
                  Subtle Mediterranean arch shape reserved for auth screens and empty states.
                </p>
              </ArchFrame>
            </CardContent>
          </Card>
        </div>

        {/* Empty, Error, Skeleton & Pagination */}
        <div className="grid gap-6 lg:grid-cols-2">
          <EmptyState
            title="No tasks yet"
            description="When tasks are published, they will appear here with rewards, deadlines, and remaining slots."
            action={<Button variant="primary">Refresh list</Button>}
          />
          <div className="space-y-4">
            <ErrorState
              title="Could not load submissions"
              message="Check your connection and retry to fetch the latest records."
              onRetry={() => toast.info("Retry action triggered")}
            />
            <ListSkeleton variant="rows" count={3} />
          </div>
        </div>

        <Card>
          <CardContent className="pt-2">
            <Pagination page={page} totalPages={5} totalItems={48} onPageChange={setPage} />
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  );
}
