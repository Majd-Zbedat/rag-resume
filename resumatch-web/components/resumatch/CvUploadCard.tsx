"use client";

import { useState } from "react";
import { FileText } from "lucide-react";

type CvUploadCardProps = {
  onUpload: (files: FileList | null) => Promise<void>;
  uploadMessage?: string | null;
  uploadError?: string | null;
  isUploading?: boolean;
  disabled?: boolean;
};

export function CvUploadCard({
  onUpload,
  uploadMessage,
  uploadError,
  isUploading,
  disabled,
}: CvUploadCardProps) {
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);

  return (
    <section className="rounded-2xl border border-[#273551] bg-[#0b172d] p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">
          <FileText className="h-4 w-4" strokeWidth={2} />
        </span>
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-zinc-100">
            Add documents
          </h2>
          <p className="text-xs text-slate-400">
            Upload files to S3 so your Knowledge Base data source can ingest them
            (sync/ingestion may take a few minutes).
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#081226] p-4">
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="file"
            multiple
            disabled={disabled || isUploading}
            onChange={(e) => setSelectedFiles(e.target.files)}
            accept=".pdf,.doc,.docx,.txt,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="block w-full cursor-pointer rounded-lg border border-white/12 bg-[#0a1429] px-3 py-2 text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-slate-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-100 hover:file:bg-slate-600"
          />
          <button
            type="button"
            disabled={disabled || isUploading || !selectedFiles?.length}
            onClick={() => onUpload(selectedFiles)}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading ? "Uploading..." : "Upload to S3"}
          </button>
        </div>

        {(uploadMessage || uploadError) && (
          <p
            className={`mt-3 text-xs ${
              uploadError ? "text-rose-300" : "text-emerald-300"
            }`}
          >
            {uploadError ?? uploadMessage}
          </p>
        )}
      </div>
    </section>
  );
}
