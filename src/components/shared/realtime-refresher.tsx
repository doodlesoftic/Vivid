"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

export function RealtimeRefresher({
  tables,
  userId,
  awardsOnly = false,
}: {
  tables: Array<"profiles" | "tasks" | "task_submissions" | "wallet_transactions" | "notifications">;
  userId?: string;
  awardsOnly?: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    const supabase = createClient();
    let channel = supabase.channel(`vivid-realtime-${userId || "global"}-${tables.join("-")}`);

    for (const table of tables) {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        (payload) => {
          if (
            table === "notifications" &&
            payload.eventType === "INSERT" &&
            userId
          ) {
            const row = payload.new as { user_id?: string; title?: string; body?: string };
            if (row.user_id === userId && row.title) {
              const lower = row.title.toLowerCase();
              const isAward =
                lower.includes("coin") ||
                lower.includes("reward") ||
                lower.includes("proof approved") ||
                lower.includes("withdrawal");
              if (!awardsOnly || isAward) {
                toast.info(row.title, {
                  description: row.body || undefined,
                });
              }
            }
          }
          router.refresh();
        }
      );
    }

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router, tables, userId, awardsOnly]);

  return null;
}
