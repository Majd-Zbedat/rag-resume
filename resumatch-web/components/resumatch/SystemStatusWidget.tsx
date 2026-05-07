"use client";

import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CloudUpload,
  Layers,
  Sparkles,
  type LucideProps,
} from "lucide-react";

export type StatusTone = "ready" | "idle" | "running" | "error";

export type StatusRow = {
  id: string;
  label: string;
  detail?: string;
  tone: StatusTone;
  Icon: LucideIcon;
};

const toneStyles: Record<
  StatusTone,
  { dot: string; label: string; iconWrap: string }
> = {
  ready: {
    dot: "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.25)]",
    label: "text-emerald-400/90",
    iconWrap: "bg-emerald-500/10 text-emerald-400",
  },
  idle: {
    dot: "bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.2)]",
    label: "text-amber-400/90",
    iconWrap: "bg-amber-500/10 text-amber-400",
  },
  running: {
    dot: "bg-sky-500 animate-pulse shadow-[0_0_0_3px_rgba(14,165,233,0.25)]",
    label: "text-sky-400/90",
    iconWrap: "bg-sky-500/10 text-sky-400",
  },
  error: {
    dot: "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.25)]",
    label: "text-rose-400/90",
    iconWrap: "bg-rose-500/10 text-rose-400",
  },
};

function RowIcon({
  Icon,
  className,
  ...rest
}: LucideProps & { Icon: LucideIcon }) {
  return <Icon className={className} strokeWidth={2} {...rest} />;
}

const defaultRows: StatusRow[] = [
  {
    id: "api",
    label: "API gateway",
    detail: "Healthy",
    tone: "ready",
    Icon: Activity,
  },
  {
    id: "s3",
    label: "S3 upload pipeline",
    detail: "Standby",
    tone: "idle",
    Icon: CloudUpload,
  },
  {
    id: "rag",
    label: "Bedrock RAG workflow",
    detail: "Idle",
    tone: "idle",
    Icon: Sparkles,
  },
  {
    id: "vector",
    label: "Vector index",
    detail: "Synced",
    tone: "ready",
    Icon: Layers,
  },
];

type SystemStatusWidgetProps = {
  rows?: StatusRow[];
  analyzing?: boolean;
};

export function SystemStatusWidget({
  rows = defaultRows,
  analyzing,
}: SystemStatusWidgetProps) {
  const displayRows = analyzing
    ? rows.map((r) =>
        r.id === "rag" || r.id === "s3"
          ? {
              ...r,
              tone: "running" as const,
              detail: "Processing…",
            }
          : r
      )
    : rows;

  return (
    <aside className="rounded-2xl border border-[#273551] bg-[#0b172d] p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-zinc-100">
            System status
          </h2>
          <p className="text-xs text-slate-400">
            Live view of backend services
          </p>
        </div>
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
      </div>

      <ul className="space-y-4">
        {displayRows.map((row) => {
          const styles = toneStyles[row.tone];
          return (
            <li
              key={row.id}
              className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-3"
            >
              <span
                className={`mt-2 h-2 w-2 shrink-0 rounded-full ${styles.dot}`}
                aria-hidden
              />
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.iconWrap}`}
              >
                <RowIcon Icon={row.Icon} className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-100">
                  {row.label}
                </p>
                <p className={`text-xs font-medium ${styles.label}`}>
                  {row.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
