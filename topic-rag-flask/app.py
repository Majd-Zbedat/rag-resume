"""
ResuMatch AI (Flask) — queries an Amazon Bedrock Knowledge Base via boto3
(`bedrock-agent-runtime` retrieve_and_generate). UI matches the ResuMatch
dashboard shell (Figma source of truth for layout/branding).

Configure with environment variables (see .env.example). On EC2, attach an
instance role with bedrock:RetrieveAndGenerate (and related KB permissions).
"""

from __future__ import annotations

import os
from typing import Any

from dotenv import load_dotenv

load_dotenv()

import boto3
from botocore.exceptions import BotoCoreError, ClientError
from flask import Flask, render_template, request, session


def _env(name: str, default: str | None = None) -> str | None:
    v = os.environ.get(name)
    if v is not None and v.strip() != "":
        return v.strip()
    return default


app = Flask(__name__)
app.secret_key = _env("FLASK_SECRET_KEY", "dev-resumatch-key-change-in-production")


def _model_arn(region: str) -> str:
    """Build modelArn for RetrieveAndGenerate. Prefer BEDROCK_MODEL_ARN for inference profiles."""
    explicit = _env("BEDROCK_MODEL_ARN")
    if explicit:
        return explicit.strip().strip('"').strip("'")

    raw = _env("BEDROCK_MODEL_ID", "anthropic.claude-3-haiku-20240307-v1:0") or ""
    model_id = raw.strip().strip('"').strip("'")

    # User pasted a full ARN into BEDROCK_MODEL_ID
    if model_id.startswith("arn:aws:bedrock:"):
        return model_id

    if not model_id:
        model_id = "anthropic.claude-3-haiku-20240307-v1:0"

    return f"arn:aws:bedrock:{region}::foundation-model/{model_id}"


# Newer KB models require explicit orchestration + generation templates with
# mandatory placeholders. Orchestration: $conversation_history$,
# $output_format_instructions$, and (for some models) $query$.
# Generation: $search_results$ and $query$.
# See https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-placeholders.html
_DEFAULT_ORCHESTRATION_PROMPT = """The following tags contain conversation history and formatting rules:
<conversation_history>
$conversation_history$
</conversation_history>

<output_instructions>
$output_format_instructions$
</output_instructions>

The user input to turn into a retrieval query is:
$query$

Rewrite this into a concise search query tailored for semantic retrieval from our knowledge base.
Reply with ONLY the retrieval query — no preamble or explanation."""

_DEFAULT_GENERATION_PROMPT = """The user question:
$query$

Here are excerpts retrieved from our knowledge base.
<documents>
$search_results$
</documents>

Answer the question accurately using only the excerpts above.
- If the excerpts do not contain the answer, say you could not find that information in the provided documents.
- Keep the answer concise and factual."""


def _prompt_text(env_key: str, default: str) -> str:
    """Optional UTF-8 file path override (recommended for longer templates)."""
    path = _env(env_key)
    if not path:
        return default
    p = os.path.abspath(path)
    try:
        with open(p, encoding="utf-8") as fh:
            t = fh.read().strip()
    except OSError as e:
        raise ValueError(f"Could not read {env_key} at {path}: {e}") from e
    if not t:
        return default
    return t


def _kb_configuration(kb_id: str, region: str) -> dict[str, Any]:
    orchestration_prompt = _prompt_text(
        "BEDROCK_ORCHESTRATION_PROMPT_FILE",
        _DEFAULT_ORCHESTRATION_PROMPT,
    )
    generation_prompt = _prompt_text(
        "BEDROCK_GENERATION_PROMPT_FILE",
        _DEFAULT_GENERATION_PROMPT,
    )
    kb_cfg: dict[str, Any] = {
        "knowledgeBaseId": kb_id,
        "modelArn": _model_arn(region),
        "orchestrationConfiguration": {
            "promptTemplate": {
                "textPromptTemplate": orchestration_prompt,
            },
        },
        "generationConfiguration": {
            "promptTemplate": {
                "textPromptTemplate": generation_prompt,
            },
        },
    }
    return kb_cfg


def _retrieve_and_generate(question: str) -> dict[str, Any]:
    region = _env("AWS_REGION", "us-east-1") or "us-east-1"
    kb_id = _env("KNOWLEDGE_BASE_ID")
    if not kb_id:
        raise ValueError(
            "KNOWLEDGE_BASE_ID is not set. Export it or add it to the environment."
        )

    client = boto3.client("bedrock-agent-runtime", region_name=region)
    kb_config = _kb_configuration(kb_id, region)

    return client.retrieve_and_generate(
        input={"text": question},
        retrieveAndGenerateConfiguration={
            "type": "KNOWLEDGE_BASE",
            "knowledgeBaseConfiguration": kb_config,
        },
    )


def _extract_answer(response: dict[str, Any]) -> str:
    out = response.get("output") or {}
    text = out.get("text")
    if text and str(text).strip():
        return str(text).strip()

    # Fallback: some responses nest generation differently
    gen = response.get("generation") or {}
    if isinstance(gen, dict):
        t = gen.get("text") or gen.get("content")
        if t:
            return str(t).strip()

    return str(response)


def _format_aws_user_error(exc: ClientError) -> str:
    raw = str(exc)
    low = raw.lower()
    base = f"AWS error: {exc}"
    if "model identifier is invalid" in low or (
        "validationexception" in low and "model" in low and "invalid" in low
    ):
        base += (
            " Set BEDROCK_MODEL_ID to a real model enabled in Bedrock "
            "(Model catalog / Model access) in this account and region "
            "(must match AWS_REGION), e.g. "
            "anthropic.claude-3-haiku-20240307-v1:0 "
            "— or set BEDROCK_MODEL_ARN to the full ARN from the console "
            "(foundation-model or inference-profile)."
        )
    return base


def _template_context(
    *,
    app_title: str | None,
    question: str | None,
    answer: str | None,
    error: str | None,
) -> dict[str, Any]:
    return {
        "app_title": app_title or _env("APP_TITLE", "ResuMatch AI"),
        "brand_name": _env("BRAND_NAME", "ResuMatch AI"),
        "hero_title": _env("HERO_TITLE", "Analyze CV Suitability"),
        "hero_subtitle": _env("HERO_SUBTITLE")
        or _env(
            "APP_SUBTITLE",
            "Upload your CV and paste the job description to get AI-powered insights and match analysis.",
        ),
        "question": question,
        "answer": answer,
        "error": error,
        "has_answer": bool(answer and str(answer).strip()),
        "has_error": bool(error and str(error).strip()),
        "analyses_display": session.get("ac", 12),
    }


@app.get("/")
def index():
    return render_template(
        "index.html",
        **_template_context(
            app_title=_env("APP_TITLE", "ResuMatch AI"),
            question=None,
            answer=None,
            error=None,
        ),
    )


@app.post("/ask")
def ask():
    title = _env("APP_TITLE", "ResuMatch AI")
    question = (request.form.get("question") or "").strip()

    if not question:
        return render_template(
            "index.html",
            **_template_context(
                app_title=title,
                question=question,
                answer=None,
                error="Please paste the complete job description (or question) first.",
            ),
        ), 400

    try:
        raw = _retrieve_and_generate(question)
        answer = _extract_answer(raw)
    except ValueError as e:
        return render_template(
            "index.html",
            **_template_context(
                app_title=title,
                question=question,
                answer=None,
                error=str(e),
            ),
        ), 400
    except (ClientError, BotoCoreError) as e:
        return render_template(
            "index.html",
            **_template_context(
                app_title=title,
                question=question,
                answer=None,
                error=_format_aws_user_error(e),
            ),
        ), 502

    session["ac"] = int(session.get("ac", 11)) + 1

    return render_template(
        "index.html",
        **_template_context(
            app_title=title,
            question=question,
            answer=answer,
            error=None,
        ),
    )


# Convenience for local dev without gunicorn
if __name__ == "__main__":
    port = int(_env("PORT", "5000") or "5000")
    app.run(host="0.0.0.0", port=port, debug=True)
