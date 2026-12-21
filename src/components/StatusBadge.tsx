import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Pencil,
  ShieldAlert,
} from "lucide-react";
import type { ItemStatus } from "@/lib/schema";

interface StatusBadgeProps {
  status: ItemStatus;
  compact?: boolean;
}

const STATUS_META: Record<
  ItemStatus,
  {
    label: string;
    className: string;
    Icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    label: "Confirmed",
    className: "bg-emerald-50 text-emerald-900 border-emerald-300",
    Icon: CheckCircle2,
  },
  assumed: {
    label: "Assumed",
    className: "bg-amber-50 text-amber-950 border-amber-300",
    Icon: HelpCircle,
  },
  missing: {
    label: "Missing",
    className: "bg-rose-50 text-rose-950 border-rose-300",
    Icon: AlertCircle,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { label, className, Icon } = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${
        compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-0.5 text-xs"
      } ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function NeedsCheckBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-950">
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Needs your check</span>
    </span>
  );
}

export function EditedByUserBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-900">
      <Pencil className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Edited by you</span>
    </span>
  );
}
