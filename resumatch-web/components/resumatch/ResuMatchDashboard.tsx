"use client";

import { useState } from "react";
import { Loader2, MessageSquare, Send, Sparkles } from "lucide-react";
import { CvUploadCard } from "./CvUploadCard";
import { JobDescriptionCard } from "./JobDescriptionCard";
import { SystemStatusWidget } from "./SystemStatusWidget";

type AnalysisPayload = {
  score: number;
  summary: string;
  matchedSkills: string[];
  improvementNeeded: string[];
  missingSkills: string[];
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export function ResuMatchDashboard() {
  const [jobDescription, setJobDescription] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUploadingDocs, setIsUploadingDocs] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const canSubmit = jobDescription.trim().length >= 40;
  const keywordTarget = 31;

  async function handleAnalyze() {
    if (!canSubmit || isAnalyzing) return;
    setError(null);
    setMessage(null);
    setAnalysis(null);
    setIsAnalyzing(true);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          jobDescription: jobDescription.trim(),
        }),
      });

      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(
          typeof body.error === "string"
            ? body.error
            : "Request failed. Try again shortly."
        );
        return;
      }

      const nextAnalysis =
        body.analysis && typeof body.analysis === "object"
          ? (body.analysis as AnalysisPayload)
          : null;
      setAnalysis(nextAnalysis);
      setMessage(
        typeof body.message === "string"
          ? body.message
          : "Analysis request accepted."
      );
    } catch {
      setError("Network error. Check your connection and retry.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function resetAnalysis() {
    setAnalysis(null);
    setMessage(null);
    setError(null);
  }

  async function handleUploadDocuments(files: FileList | null) {
    if (!files?.length || isUploadingDocs) return;
    setUploadError(null);
    setUploadMessage(null);
    setIsUploadingDocs(true);

    try {
      const formData = new FormData();
      Array.from(files).forEach((file) => {
        formData.append("documents", file);
      });

      const res = await fetch("/api/upload-documents", {
        method: "POST",
        body: formData,
      });
      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        setUploadError(
          typeof body.error === "string"
            ? body.error
            : "Upload failed. Please try again."
        );
        return;
      }

      setUploadMessage(
        typeof body.message === "string"
          ? body.message
          : "Documents uploaded successfully."
      );
    } catch {
      setUploadError("Network error while uploading documents.");
    } finally {
      setIsUploadingDocs(false);
    }
  }

  async function handleAskDocuments() {
    const question = chatInput.trim();
    if (question.length < 3 || isChatLoading) return;

    setChatMessages((prev) => [...prev, { role: "user", content: question }]);
    setChatInput("");
    setIsChatLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg =
          typeof body.error === "string"
            ? body.error
            : "Chat request failed. Try again.";
        setChatMessages((prev) => [
          ...prev,
          { role: "assistant", content: msg },
        ]);
        return;
      }

      const answer =
        typeof body.answer === "string" ? body.answer : "No answer returned.";
      setChatMessages((prev) => [...prev, { role: "assistant", content: answer }]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Network error while asking documents.",
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  }

  if (analysis) {
    const matchedCount = analysis.matchedSkills.length;
    const improvementCount = analysis.improvementNeeded.length;
    const missingCount = analysis.missingSkills.length;
    const score = Math.max(0, Math.min(100, analysis.score));
    const ringProgress = Math.round((score / 100) * 360);

    return (
      <div className="min-h-full bg-[#040a18] text-slate-100">
        <header className="border-b border-white/10 bg-[#050d20]">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 items-center rounded-md bg-sky-500 px-2 text-xs font-semibold text-white">
                ResuMatch AI
              </span>
              <nav className="hidden items-center gap-5 text-sm text-slate-300 sm:flex">
                <span className="text-white">Dashboard</span>
                <span className="text-slate-400">History</span>
                <span className="text-slate-400">Profile</span>
              </nav>
            </div>
            <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              AWS Bedrock: Connected
            </span>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Analysis Results</h1>
              <p className="mt-1 text-sm text-slate-400">
                AI-powered insights based on indexed documents and the target job
                description.
              </p>
            </div>
            <button
              type="button"
              onClick={resetAnalysis}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10"
            >
              New analysis
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <section className="rounded-xl border border-[#273551] bg-[#0b172d] p-6 lg:col-span-8">
              <h2 className="text-xl font-semibold">Suitability Score</h2>
              <div className="mt-5 flex flex-col gap-5 md:flex-row md:items-center">
                <div
                  className="relative grid h-32 w-32 place-items-center rounded-full"
                  style={{
                    background: `conic-gradient(#1d9bf0 ${ringProgress}deg, rgba(148,163,184,0.22) 0deg)`,
                  }}
                >
                  <div className="grid h-24 w-24 place-items-center rounded-full bg-[#0b172d] text-4xl font-bold text-sky-400">
                    {score}%
                  </div>
                </div>
                <div>
                  <p className="text-2xl font-semibold">Excellent Match!</p>
                  <p className="mt-2 max-w-xl text-sm text-slate-300">
                    {analysis.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium">
                    <span className="text-emerald-400">{matchedCount} Skills Matched</span>
                    <span className="text-amber-400">{improvementCount} To Improve</span>
                    <span className="text-rose-400">{missingCount} Missing</span>
                  </div>
                </div>
              </div>
            </section>

            <aside className="space-y-4 lg:col-span-4">
              <div className="rounded-xl border border-[#273551] bg-[#0b172d] p-4">
                <h3 className="mb-3 text-lg font-semibold">Quick Stats</h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Keywords Matched:</dt>
                    <dd className="font-semibold text-slate-200">
                      {matchedCount}/{keywordTarget}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Experience Level:</dt>
                    <dd className="font-semibold text-slate-200">Senior</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Years Required:</dt>
                    <dd className="font-semibold text-slate-200">5+</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Salary Range:</dt>
                    <dd className="font-semibold text-slate-200">$120k-$160k</dd>
                  </div>
                </dl>
              </div>
            </aside>

            <section className="rounded-xl border border-[#273551] bg-[#0b172d] p-6 lg:col-span-8">
              <h2 className="text-xl font-semibold">Skill Gap Analysis</h2>
              <div className="mt-5 space-y-5">
                <div>
                  <p className="mb-2 text-sm font-semibold text-emerald-400">Matched Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-emerald-400/20 bg-emerald-500/10 px-2 py-1 text-xs text-emerald-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold text-amber-400">
                    Improvement Needed
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.improvementNeeded.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-amber-400/20 bg-amber-500/10 px-2 py-1 text-xs text-amber-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold text-rose-400">Missing Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.missingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-rose-400/20 bg-rose-500/10 px-2 py-1 text-xs text-rose-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-[#273551] bg-[#0b172d] p-6 lg:col-span-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xl font-semibold">AI Insights</h2>
                <span className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-xs text-slate-300">
                  Refreshing...
                </span>
              </div>
              <ul className="space-y-2 text-sm text-slate-300">
                <li>
                  Your profile demonstrates strong relevance to this role with high
                  overlap in core technologies.
                </li>
                <li>
                  Prioritize adding concrete examples for system design and
                  microservices delivery to increase confidence.
                </li>
                <li>
                  Highlight containerization and GraphQL exposure to close key hiring
                  gaps.
                </li>
              </ul>
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#040a18] text-slate-100">
      <header className="border-b border-white/10 bg-[#050d20]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/25">
              <Sparkles className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400/90">
                ResuMatch
              </p>
              <h1 className="text-lg font-semibold tracking-tight text-zinc-50">
                Suitability analyzer
              </h1>
            </div>
          </div>
          <span className="hidden rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300 shadow-sm sm:inline-flex">
            Dashboard
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-8">
            <CvUploadCard
              onUpload={handleUploadDocuments}
              uploadMessage={uploadMessage}
              uploadError={uploadError}
              isUploading={isUploadingDocs}
              disabled={isAnalyzing}
            />
            <JobDescriptionCard
              value={jobDescription}
              onChange={setJobDescription}
              disabled={isAnalyzing}
            />
            <section className="rounded-2xl border border-[#273551] bg-[#0b172d] p-6 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400">
                  <MessageSquare className="h-4 w-4" strokeWidth={2} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold tracking-tight text-zinc-100">
                    Ask documents (chat)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ask anything about your Knowledge Base content.
                  </p>
                </div>
              </div>

              <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-[#081226] p-3">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No messages yet. Example: &quot;What are the main backend skills
                    in the documents?&quot;
                  </p>
                ) : (
                  chatMessages.map((item, idx) => (
                    <div
                      key={`${item.role}-${idx}`}
                      className={`rounded-lg px-3 py-2 text-xs ${
                        item.role === "user"
                          ? "ml-8 bg-sky-600/20 text-sky-100"
                          : "mr-8 bg-slate-700/50 text-slate-100"
                      }`}
                    >
                      {item.content}
                    </div>
                  ))
                )}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  value={chatInput}
                  disabled={isChatLoading}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAskDocuments();
                    }
                  }}
                  placeholder="Ask about your uploaded documents..."
                  className="w-full rounded-lg border border-white/12 bg-[#081226] px-3 py-2 text-sm text-zinc-100 outline-none ring-sky-500/30 placeholder:text-slate-500 focus:border-sky-400 focus:ring-2"
                />
                <button
                  type="button"
                  disabled={isChatLoading || chatInput.trim().length < 3}
                  onClick={handleAskDocuments}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isChatLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Ask
                </button>
              </div>
            </section>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-400">
                {canSubmit
                  ? "Ready to analyze using your Knowledge Base documents."
                  : "Add a fuller job description (40+ chars) to enable analyze."}
              </p>
              <button
                type="button"
                disabled={!canSubmit || isAnalyzing}
                onClick={handleAnalyze}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition hover:from-violet-500 hover:to-indigo-500 disabled:pointer-events-none disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      aria-hidden
                    />
                    <span>Analyzing suitability…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 shrink-0 opacity-95" />
                    <span>Analyze suitability</span>
                  </>
                )}
              </button>
            </div>

            {(message || error) && (
              <div
                role="status"
                className={`rounded-xl border px-4 py-3 text-sm ${
                  error
                    ? "border-rose-500/40 bg-rose-950/40 text-rose-100"
                    : "border-emerald-500/40 bg-emerald-950/35 text-emerald-50"
                }`}
              >
                {error ?? message}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-8">
            <SystemStatusWidget analyzing={isAnalyzing} />
          </div>
        </div>
      </main>
    </div>
  );
}
