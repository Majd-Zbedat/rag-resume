import {
  BedrockAgentClient,
  StartIngestionJobCommand,
} from "@aws-sdk/client-bedrock-agent";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = /\.(pdf|doc|docx|txt)$/i;

function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

function normalizePrefix(prefix: string | undefined): string {
  if (!prefix) return "";
  return prefix
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
}

function safeBaseName(fileName: string): string {
  const base = fileName.replace(/\\/g, "/").split("/").pop() ?? "";
  if (!base || base === "." || base === "..") {
    throw new Error("Invalid file name.");
  }
  if (base.includes("..")) {
    throw new Error("Invalid file name.");
  }
  return base;
}

function objectKey(prefix: string, fileName: string): string {
  const base = safeBaseName(fileName);
  if (!prefix) return base;
  return `${prefix}/${base}`;
}

function contentTypeFor(fileName: string, fallback: string): string {
  const low = fileName.toLowerCase();
  if (low.endsWith(".pdf")) return "application/pdf";
  if (low.endsWith(".txt")) return "text/plain";
  if (low.endsWith(".doc")) return "application/msword";
  if (low.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return fallback || "application/octet-stream";
}

export async function POST(request: NextRequest) {
  const bucket = env("S3_UPLOAD_BUCKET");
  const region = env("AWS_REGION") ?? "us-east-1";
  const prefix = normalizePrefix(env("S3_UPLOAD_PREFIX"));

  if (!bucket) {
    return NextResponse.json(
      {
        error:
          "S3 is not configured. Set S3_UPLOAD_BUCKET (and optionally S3_UPLOAD_PREFIX like docs-resume) in .env.local, restart the dev server, and ensure AWS credentials can s3:PutObject.",
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data payload." },
      { status: 400 }
    );
  }

  const rawDocs = formData.getAll("documents");
  const docs = rawDocs.filter((entry): entry is File => entry instanceof File);

  if (!docs.length) {
    return NextResponse.json(
      { error: "Attach at least one document in `documents`." },
      { status: 400 }
    );
  }

  for (const doc of docs) {
    if (!doc.name || !ALLOWED_EXT.test(doc.name)) {
      return NextResponse.json(
        { error: "Only .pdf, .doc, .docx, and .txt documents are allowed." },
        { status: 400 }
      );
    }

    if (doc.size === 0) {
      return NextResponse.json(
        { error: `File ${doc.name} is empty.` },
        { status: 400 }
      );
    }

    if (doc.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        {
          error: `File ${doc.name} exceeds max size (${MAX_FILE_BYTES / 1024 / 1024} MB).`,
        },
        { status: 400 }
      );
    }
  }

  const s3 = new S3Client({ region });
  const uploaded: Array<{
    key: string;
    bucket: string;
    sizeBytes: number;
    contentType: string;
  }> = [];

  try {
    for (const doc of docs) {
      const key = objectKey(prefix, doc.name);
      const body = Buffer.from(await doc.arrayBuffer());
      const contentType = contentTypeFor(doc.name, doc.type);

      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        })
      );

      uploaded.push({
        key,
        bucket,
        sizeBytes: doc.size,
        contentType,
      });
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      {
        error: `S3 upload failed: ${msg}`,
      },
      { status: 502 }
    );
  }

  const kbId = env("KNOWLEDGE_BASE_ID");
  const dataSourceId = env("KNOWLEDGE_BASE_DATA_SOURCE_ID");
  let ingestionJobId: string | undefined;

  if (kbId && dataSourceId) {
    try {
      const agent = new BedrockAgentClient({ region });
      const out = await agent.send(
        new StartIngestionJobCommand({
          knowledgeBaseId: kbId,
          dataSourceId,
          clientToken: randomUUID(),
        })
      );
      ingestionJobId = out.ingestionJob?.ingestionJobId;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return NextResponse.json(
        {
          message: `Uploaded ${uploaded.length} file(s) to s3://${bucket}/${prefix ? `${prefix}/` : ""}. Knowledge Base sync failed: ${msg}. Start an ingestion job manually in the Bedrock console.`,
          uploaded,
          ingestionJob: null,
        },
        { status: 200 }
      );
    }
  }

  const s3UriPrefix = `s3://${bucket}/${prefix ? `${prefix}/` : ""}`;
  let message = `Uploaded ${uploaded.length} file(s) to ${s3UriPrefix}. Objects: ${uploaded.map((u) => u.key).join(", ")}.`;
  if (ingestionJobId) {
    message += ` Knowledge Base ingestion started (job ${ingestionJobId}).`;
  } else if (!kbId || !dataSourceId) {
    message +=
      " To index new files in your Knowledge Base, run an ingestion/sync for the S3 data source in the Bedrock console (or set KNOWLEDGE_BASE_ID and KNOWLEDGE_BASE_DATA_SOURCE_ID to trigger sync automatically).";
  }

  return NextResponse.json({
    message,
    uploaded,
    ingestionJob: ingestionJobId ? { ingestionJobId } : null,
  });
}
