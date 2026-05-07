import {
  Activity,
  Cloud,
  Database,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

type StatusTone = "ok" | "idle" | "warn";

const toneStyles: Record<
  StatusTone,
  { dot: string; label: string }
> = {
  ok: {
    dot: "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.25)]",
    label: "text-emerald-700 dark:text-emerald-400",
  },
  idle: {
    dot: "bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.25)]",
    label: "text-amber-800 dark:text-amber-300",
  },
  warn: {
    dot: "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.25)]",
    label: "text-rose-700 dark:text-rose-400",
  },
};

function StatusRow(props: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  tone: StatusTone;
}) {
  const Icon = props.icon;
  const t = toneStyles[props.tone];
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border-soft bg-black/[0.02] px-3 py-2.5 dark:bg-white/[0.04]">
      <div className="mt-0.5 rounded-lg bg-accent-muted p-2 text-accent">
        <Icon className="size-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={`size-2 shrink-0 rounded-full ${t.dot}`}
            aria-hidden
          />
          <p className="text-sm font-medium text-foreground">{props.title}</p>
        </div>
        <p className={`mt-0.5 text-xs ${t.label}`}>{props.subtitle}</p>
      </div>
    </div>
  );
}

export function SystemStatusWidget() {
  return (
    <aside className="flex h-full flex-col rounded-2xl border border-border-soft bg-surface p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
      <div className="mb-4 flex items-center gap-2">
        <span className="rounded-lg bg-accent-muted p-2 text-accent">
          <Activity className="size-4" aria-hidden />
        </span>
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            System status
          </h2>
          <p className="text-xs text-foreground/55">Live pipeline health</p>
        </div>
      </div>

      <ul className="flex flex-col gap-3" role="list">
        <li>
          <StatusRow
            icon={Sparkles}
            title="Bedrock RAG"
            subtitle="Idle — triggers on analyze"
            tone="idle"
          />
        </li>
        <li>
          <StatusRow
            icon={Cloud}
            title="S3 ingestion"
            subtitle="Ready — upload endpoint stubbed"
            tone="ok"
          />
        </li>
        <li>
          <StatusRow
            icon={Database}
            title="Vector index"
            subtitle="Operational"
            tone="ok"
          />
        </li>
      </ul>

      <p className="mt-auto pt-6 text-[11px] leading-relaxed text-foreground/45">
        Status lines are UI placeholders. Wire them to your Bedrock / S3
        callbacks when the backend is connected.
      </p>
    </aside>
  );
}
