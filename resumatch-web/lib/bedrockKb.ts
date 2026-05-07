import {
  RetrieveAndGenerateCommand,
  BedrockAgentRuntimeClient,
} from "@aws-sdk/client-bedrock-agent-runtime";
import { GetCallerIdentityCommand, STSClient } from "@aws-sdk/client-sts";

function env(name: string, fallback?: string): string {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (fallback) return fallback;
  throw new Error(`Missing required environment variable: ${name}`);
}

/**
 * RetrieveAndGenerate calls GetInferenceProfile; that API rejects the “empty account”
 * form `arn:aws:bedrock:region::inference-profile/…`. Use the 12-digit account from STS.
 */
function normalizeBedrockModelArn(arn: string, accountId: string): string {
  const trimmed = arn.trim();
  const m =
    /^arn:aws:bedrock:([a-z0-9-]{1,20})::inference-profile\/(.+)$/.exec(trimmed);
  if (m) {
    const [, arnRegion, profileId] = m;
    return `arn:aws:bedrock:${arnRegion}:${accountId}:inference-profile/${profileId}`;
  }
  return trimmed;
}

function isInferenceProfileId(modelIdOrArn: string): boolean {
  return (
    modelIdOrArn.startsWith("us.") ||
    modelIdOrArn.startsWith("eu.") ||
    modelIdOrArn.startsWith("apac.") ||
    modelIdOrArn.startsWith("jp.") ||
    modelIdOrArn.startsWith("au.") ||
    modelIdOrArn.startsWith("global.")
  );
}

function toModelArn(region: string, modelIdOrArn: string, accountId: string): string {
  if (modelIdOrArn.startsWith("arn:aws:bedrock:")) {
    return normalizeBedrockModelArn(modelIdOrArn, accountId);
  }
  if (isInferenceProfileId(modelIdOrArn)) {
    return `arn:aws:bedrock:${region}:${accountId}:inference-profile/${modelIdOrArn}`;
  }
  return `arn:aws:bedrock:${region}::foundation-model/${modelIdOrArn}`;
}

let cachedAccountId: string | undefined;
let accountIdPromise: Promise<string> | undefined;

async function resolveAwsAccountId(region: string): Promise<string> {
  const fromEnv = process.env.AWS_ACCOUNT_ID?.trim();
  if (fromEnv && /^\d{12}$/.test(fromEnv)) {
    cachedAccountId = fromEnv;
    return fromEnv;
  }
  if (cachedAccountId) return cachedAccountId;
  if (!accountIdPromise) {
    const sts = new STSClient({ region });
    accountIdPromise = (async () => {
      const out = await sts.send(new GetCallerIdentityCommand({}));
      const id = out.Account;
      if (!id) {
        throw new Error("STS GetCallerIdentity returned no Account id.");
      }
      cachedAccountId = id;
      return id;
    })();
  }
  return accountIdPromise;
}

async function resolveModelArns(
  region: string,
  accountId: string
): Promise<string[]> {
  const explicitArn = process.env.BEDROCK_MODEL_ARN?.trim();
  if (explicitArn) {
    return [normalizeBedrockModelArn(explicitArn, accountId)];
  }

  const configuredModel = process.env.BEDROCK_MODEL_ID?.trim();
  if (!configuredModel) {
    throw new Error(
      "Missing model configuration. Set BEDROCK_MODEL_ID (inference profile ID e.g. us.anthropic.claude-opus-4-5-20251101-v1:0, or a foundation model ID) or set BEDROCK_MODEL_ARN."
    );
  }

  return [toModelArn(region, configuredModel, accountId)];
}

async function getBedrockRuntimeConfig() {
  const region = process.env.AWS_REGION?.trim() ?? "us-east-1";
  const knowledgeBaseId = env("KNOWLEDGE_BASE_ID");
  const accountId = await resolveAwsAccountId(region);
  const modelArns = await resolveModelArns(region, accountId);
  return { region, knowledgeBaseId, modelArns };
}

export async function retrieveFromKnowledgeBase(inputText: string) {
  const { region, knowledgeBaseId, modelArns } = await getBedrockRuntimeConfig();
  const client = new BedrockAgentRuntimeClient({ region });
  let lastError: unknown;

  for (const modelArn of modelArns) {
    try {
      const command = new RetrieveAndGenerateCommand({
        input: { text: inputText },
        retrieveAndGenerateConfiguration: {
          type: "KNOWLEDGE_BASE",
          knowledgeBaseConfiguration: {
            knowledgeBaseId,
            modelArn,
          },
        },
      });

      const response = await client.send(command);
      const outputText = response.output?.text?.trim();
      if (!outputText) {
        throw new Error("Bedrock returned an empty response.");
      }
      return outputText;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const shouldTryNext =
        /legacy|access denied|not found|validation|model/i.test(message);
      if (!shouldTryNext) {
        throw error;
      }
    }
  }

  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `${msg}. Tried models: ${modelArns
      .map((arn) => arn.split("/").pop() ?? arn)
      .join(
        ", "
      )}. Many Anthropic models require a cross-region inference profile ID (e.g. us.anthropic.…) — not the bare foundation model ID. Inference profile ARNs must include your account ID (this app resolves it via STS or AWS_ACCOUNT_ID). Paste the full profile ARN from Bedrock Model access into BEDROCK_MODEL_ARN if needed.`
  );
}
