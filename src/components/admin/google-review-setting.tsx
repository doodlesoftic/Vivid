"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Save } from "lucide-react";
import { toast } from "sonner";
import { updateGoogleReviewUrlAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function GoogleReviewSetting({ initialUrl }: { initialUrl: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateGoogleReviewUrlAction(url);
    setSaving(false);
    if (!res.success) {
      toast.error(res.error || "Could not save Google review link");
      return;
    }
    toast.success("Google review link updated");
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Google Review Link (Optional)</CardTitle>
        <CardDescription>
          Shown equally to all members who used your service. No coins, reward, rating request, or
          proof are attached.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="google-review-url">Google review URL</Label>
            <Input
              id="google-review-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://g.page/r/your-place/review"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" isLoading={saving}>
              <Save aria-hidden="true" />
              Save link
            </Button>
            {url.trim() && (
              <Button asChild variant="secondary">
                <a href={url.trim()} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden="true" />
                  Test
                </a>
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
