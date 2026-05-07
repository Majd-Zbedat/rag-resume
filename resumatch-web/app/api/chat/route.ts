import { NextRequest, NextResponse } from "next/server";
import { retrieveFromKnowledgeBase } from "@/lib/bedrockKb";

export async function POST(request: NextRequest) {
  let payload: Record<string, unknown> | null = null;

  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Expected JSON payload." },
      { status: 400 }
    );
  }

  const questionRaw = payload?.question;
  const question = typeof questionRaw === "string" ? questionRaw.trim() : "";

  if (question.length < 3) {
    return NextResponse.json(
      { error: "Question must be at least 3 characters." },
      { status: 400 }
    );
  }

  const prompt = [
    "You are a document assistant.",
    "Answer ONLY using the retrieved knowledge base content.",
    "If documents do not contain the answer, say exactly what is missing.",
    `Question: ${question}`,
  ].join("\n");

  try {
    const answer = await retrieveFromKnowledgeBase(prompt);
    return NextResponse.json({ answer });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: `Chat request failed: ${message}` },
      { status: 502 }
    );
  }
}

