import { NextRequest, NextResponse } from "next/server";
import { retrieveFromKnowledgeBase } from "@/lib/bedrockKb";

type AnalysisPayload = {
  score: number;
  summary: string;
  matchedSkills: string[];
  improvementNeeded: string[];
  missingSkills: string[];
};

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;
    try {
      return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function normalizeAnalysis(raw: Record<string, unknown> | null): AnalysisPayload | null {
  if (!raw) return null;
  const scoreRaw = raw.score;
  const scoreNum = typeof scoreRaw === "number" ? scoreRaw : Number(scoreRaw);
  if (!Number.isFinite(scoreNum)) return null;

  const summary = typeof raw.summary === "string" ? raw.summary : "";
  if (!summary) return null;

  return {
    score: Math.max(0, Math.min(100, Math.round(scoreNum))),
    summary,
    matchedSkills: asStringArray(raw.matchedSkills),
    improvementNeeded: asStringArray(raw.improvementNeeded),
    missingSkills: asStringArray(raw.missingSkills),
  };
}

export async function POST(request: NextRequest) {
  let payload: Record<string, unknown> | null = null;

  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    // Allow form submissions as fallback.
    try {
      const formData = await request.formData();
      payload = {
        jobDescription: formData.get("jobDescription"),
      };
    } catch {
      return NextResponse.json(
        { error: "Expected JSON or multipart/form-data payload." },
        { status: 400 }
      );
    }
  }

  const jobDescriptionRaw = payload?.jobDescription;
  const jobDescription =
    typeof jobDescriptionRaw === "string" ? jobDescriptionRaw.trim() : "";

  if (jobDescription.length < 40) {
    return NextResponse.json(
      {
        error:
          "Job description (`jobDescription`) must be at least 40 characters.",
      },
      { status: 400 }
    );
  }

  const prompt = [
    "You are a hiring analyst.",
    "Use ONLY information retrieved from the knowledge base documents.",
    "If key evidence is missing, say so in summary and lower score.",
    "Return ONLY valid JSON with this exact shape:",
    "{",
    '  "score": number,',
    '  "summary": string,',
    '  "matchedSkills": string[],',
    '  "improvementNeeded": string[],',
    '  "missingSkills": string[]',
    "}",
    "Evaluate this job description:",
    jobDescription,
  ].join("\n");

  try {
    const modelText = await retrieveFromKnowledgeBase(prompt);
    const parsed = parseJsonObject(modelText);
    const analysis = normalizeAnalysis(parsed);

    if (!analysis) {
      return NextResponse.json(
        {
          error:
            "Bedrock returned an unexpected response format. Try again after syncing the KB data source.",
          raw: modelText,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      message: "Analysis generated from Bedrock Knowledge Base documents.",
      received: {
        jobDescriptionLength: jobDescription.length,
      },
      analysis,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        error: `Knowledge Base analysis failed: ${message}`,
      },
      { status: 502 }
    );
  }
}
