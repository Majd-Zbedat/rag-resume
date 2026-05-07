"use client";

import { AlignLeft } from "lucide-react";

type JobDescriptionCardProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function JobDescriptionCard({
  value,
  onChange,
  disabled,
}: JobDescriptionCardProps) {
  return (
    <section className="flex min-h-[280px] flex-1 flex-col rounded-2xl border border-[#273551] bg-[#0b172d] p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400">
          <AlignLeft className="h-4 w-4" strokeWidth={2} />
        </span>
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-zinc-100">
            Job description
          </h2>
          <p className="text-xs text-slate-400">
            Paste the full posting — we&apos;ll compare it to your indexed documents
          </p>
        </div>
      </div>
      <textarea
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste the role title, responsibilities, and required skills..."
        rows={10}
        className="min-h-[200px] w-full flex-1 resize-y rounded-xl border border-white/12 bg-[#081226] px-4 py-3 text-sm leading-relaxed text-zinc-100 outline-none ring-violet-500/30 placeholder:text-slate-500 focus:border-violet-400 focus:ring-2"
      />
    </section>
  );
}
