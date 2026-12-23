import { CheckCircle2, Coins, HelpCircle, Mail, ShieldCheck, Upload } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FAQS = [
  {
    q: "How do I earn coins?",
    a: "Pick an open task, read the steps, complete the action, and submit your proof. Once an admin approves your proof, the exact coin reward is credited to your wallet.",
  },
  {
    q: "Is uploading a screenshot mandatory?",
    a: "No. Adding a screenshot is optional. A clear written response is valid, and you can also attach a JPG, PNG, or WebP image (up to 5 MB) if helpful.",
  },
  {
    q: "Why does a task say \"All slots filled\"?",
    a: "Some tasks have a limited number of completions. Once all slots are taken, new submissions are paused. If an admin rejects a submission, a slot reopens automatically.",
  },
  {
    q: "What if my proof is rejected?",
    a: "You can check the admin's rejection reason under My tasks → Rejected and resubmit updated proof if the task is still open before its deadline.",
  },
  {
    q: "When will coins appear in my wallet?",
    a: "Coins appear immediately after admin approval and update live in your Wallet balance and header coin chip. Submissions still waiting show under Coins in review.",
  },
];

export default function UserHelpPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Help & FAQ"
        description="Learn how Vivid tasks, proof verification, and coins work."
      />

      {/* How coins work */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[18px]">How coins work</CardTitle>
          <CardDescription>Four simple steps from task to verified wallet balance.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: CheckCircle2, title: "1. Pick a task", desc: "Check reward coins, slots left, and deadline." },
            { icon: Upload, title: "2. Submit proof", desc: "Write your response and optionally attach an image." },
            { icon: ShieldCheck, title: "3. Admin review", desc: "Admins verify every submission fairly." },
            { icon: Coins, title: "4. Earn coins", desc: "Approved coins are credited once to your wallet." },
          ].map((step) => (
            <div
              key={step.title}
              className="rounded-[10px] border border-border-subtle bg-background p-4"
            >
              <step.icon className="h-5 w-5 text-aegean" aria-hidden="true" />
              <p className="mt-2.5 text-[14px] font-semibold text-ink">{step.title}</p>
              <p className="mt-1 text-[13px] text-muted-text">{step.desc}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle className="inline-flex items-center gap-2 text-[18px]">
            <HelpCircle className="h-4 w-4 text-aegean" aria-hidden="true" />
            Frequently asked questions
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border-subtle">
          {FAQS.map((item) => (
            <div key={item.q} className="py-4 first:pt-0 last:pb-0">
              <h3 className="text-[15px] font-semibold text-ink">{item.q}</h3>
              <p className="mt-1 text-[14px] text-muted-text">{item.a}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Contact support */}
      <Card className="border-aegean/30 bg-aegean-tint/40 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-aegean text-white">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold text-ink">Need help from our team?</h2>
              <p className="mt-0.5 text-[14px] text-muted-text">
                Share your official support email, phone, or WhatsApp link and we will display it
                here.
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
