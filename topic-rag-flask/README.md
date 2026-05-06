# ResuMatch AI — Flask + Amazon Bedrock Knowledge Base

## What this is

A Flask web app that sends job-description text (stored as `question` in Bedrock calls) through **Bedrock Knowledge Base** **`retrieve_and_generate`**. Optional **CV file upload** appears in the UI for ResuMatch-style parity; ingest to S3 and wire into your pipeline separately if needed. Layout matches the dark **ResuMatch AI** dashboard reference (nav, hero, CV + JD cards, Analyze action, sidebar status panel).

## Prerequisites

- AWS credentials available to boto3 (local: `aws configure` profile; EC2: **IAM instance role**).
- IAM permission to call **`bedrock:RetrieveAndGenerate`** (and KB retrieval as required by your account).
- Bedrock Knowledge Base created and synced (Part A).

## Configuration

Copy `.env.example` to `.env` and fill values, **or** export variables in your shell / EC2:

| Variable | Description |
|----------|-------------|
| `AWS_REGION` | Region where the KB exists (default `us-east-1`). |
| `KNOWLEDGE_BASE_ID` | **Required.** Your Knowledge Base ID. |
| `BEDROCK_MODEL_ID` | Foundation **model identifier** exactly as shown in AWS (e.g. `anthropic.claude-3-haiku-20240307-v1:0`). Must be granted under **Bedrock → Model access** for this account **and region**. Fake or mistyped IDs return “model identifier is invalid”. |
| `BEDROCK_MODEL_ARN` | Full ARN from the console; overrides `BEDROCK_MODEL_ID`. Use for **inference profiles** when required. |
| `BEDROCK_ORCHESTRATION_PROMPT_FILE` | Optional orchestration template UTF-8 file. Must include `$conversation_history$`, `$output_format_instructions$`, and `$query$` (many models require all three). |
| `BEDROCK_GENERATION_PROMPT_FILE` | Optional generation template UTF-8 file. Must include `$search_results$` and `$query$`. |
| `APP_TITLE` | Browser tab title. |
| `HERO_TITLE` | Main dashboard heading (default `Analyze CV Suitability`). |
| `HERO_SUBTITLE` | Subtitle under hero; falls back to `APP_SUBTITLE` if empty. |
| `APP_SUBTITLE` | Alternative hero subtitle when `HERO_SUBTITLE` is not set. |
| `BRAND_NAME` | Top-left nav label (default `ResuMatch AI`). |
| `FLASK_SECRET_KEY` | Secret for Flask session cookie (recommended in production). |
| `PORT` | Dev server port (default `5000`). |

If you see **`The provided model identifier is invalid`**, the model ID or ARN doesn’t exist in **`AWS_REGION`**, isn’t enabled for your account, or should be **`BEDROCK_MODEL_ARN`** (inference profile). Use the **[models by Region](https://docs.aws.amazon.com/bedrock/latest/userguide/models-regions.html)** list and **Bedrock → Model access**.

If you see **`Custom prompt templates must be provided`** (or missing **`$query$`**), enable the bundled defaults in code or customize files under **`BEDROCK_*_PROMPT_FILE`** (matching console “Reset to default” text if needed).

## Run locally

```bash
cd topic-rag-flask
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt
set KNOWLEDGE_BASE_ID=YOUR_ID   # Windows cmd
set AWS_REGION=us-east-1
python app.py
```

Open `http://127.0.0.1:5000`, submit a question, and confirm the answer comes from your KB.

## Docker (Part C preview)

```bash
docker build -t topic-rag-flask .
docker run --rm -p 5000:5000 ^
  -e AWS_REGION=us-east-1 ^
  -e KNOWLEDGE_BASE_ID=YOUR_ID ^
  -e AWS_ACCESS_KEY_ID=... ^
  -e AWS_SECRET_ACCESS_KEY=... ^
  topic-rag-flask
```

On EC2, prefer **IAM role** and omit static keys.

## Submission checklist (student)

- [ ] Topic chosen; documents listed in this README (edit this section).
- [ ] Screenshots: Bedrock KB, sync, Flask in browser, EC2, public URL, Docker running, one Q&A.
- [ ] After testing: **delete** EC2 and other temporary AWS resources; note what you removed below.

**Documents used:** *(edit)*  
**Public URL/IP used during testing:** *(edit)*  
**Resources deleted after completion:** *(edit)*
