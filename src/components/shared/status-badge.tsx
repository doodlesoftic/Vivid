import {
  Ban,
  CheckCircle2,
  Clock,
  FileClock,
  FileEdit,
  PlayCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AccountStatus, SubmissionStatus, TaskStatus } from "@/lib/constants";

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  switch (status) {
    case "approved":
      return (
        <Badge variant="success">
          <CheckCircle2 aria-hidden="true" />
          Active
        </Badge>
      );
    case "pending":
      return (
        <Badge variant="primary">
          <Clock aria-hidden="true" />
          In progress
        </Badge>
      );
    case "draft":
      return (
        <Badge variant="neutral" className="border border-border-subtle">
          <FileEdit aria-hidden="true" />
          Draft
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="error">
          <XCircle aria-hidden="true" />
          Rejected
        </Badge>
      );
    case "blocked":
      return (
        <Badge variant="error">
          <Ban aria-hidden="true" />
          Blocked
        </Badge>
      );
  }
}

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  switch (status) {
    case "completed":
      return (
        <Badge variant="success">
          <CheckCircle2 aria-hidden="true" />
          Completed
        </Badge>
      );
    case "under_review":
      return (
        <Badge variant="primary">
          <FileClock aria-hidden="true" />
          In review
        </Badge>
      );
    case "in_progress":
      return (
        <Badge className="border border-blue-200 bg-blue-50 font-semibold text-blue-700">
          <PlayCircle aria-hidden="true" />
          In progress
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="error">
          <XCircle aria-hidden="true" />
          Rejected
        </Badge>
      );
  }
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  switch (status) {
    case "published":
      return (
        <Badge variant="success">
          <CheckCircle2 aria-hidden="true" />
          Published
        </Badge>
      );
    case "draft":
      return (
        <Badge variant="neutral">
          <Clock aria-hidden="true" />
          Draft
        </Badge>
      );
    case "unpublished":
      return (
        <Badge variant="primary">
          <Clock aria-hidden="true" />
          Unpublished
        </Badge>
      );
    case "archived":
      return (
        <Badge variant="error">
          <Ban aria-hidden="true" />
          Archived
        </Badge>
      );
  }
}
