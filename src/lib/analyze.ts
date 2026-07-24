import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";

import {
  incidentCapsuleSchema,
  normalizeSignal,
  validateCapsuleCitations,
  type Evidence,
  type IncidentCapsule,
} from "./signal";

export async function analyzeSignal(input: {
  signal: string;
  evidence: Evidence[];
}): Promise<{
  capsule: IncidentCapsule;
  receipt: {
    provider: "OpenAI";
    model: string;
    responseId: string;
    inputTokens: number | null;
    outputTokens: number | null;
  };
}> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_MODEL ?? "gpt-5.6-luna";
  const client = new OpenAI({ apiKey, maxRetries: 0, timeout: 20_000 });
  const sourceText = input.evidence
    .map(
      (item, index) =>
        `[${index + 1}] ${item.title}\nURL: ${item.url}\nExcerpt: ${item.excerpt}`,
    )
    .join("\n\n");

  const response = await client.responses.parse({
    model,
    store: false,
    input: [
      {
        role: "system",
        content:
          "You are an incident handoff analyst. Separate verified facts from hypotheses. Every fact must cite one of the supplied source URLs exactly. Do not claim a code fix or root cause is proven. Use plain language and no em dashes.",
      },
      {
        role: "user",
        content: `CUSTOMER SIGNAL\n${normalizeSignal(input.signal)}\n\nCURRENT EVIDENCE\n${sourceText}`,
      },
    ],
    text: {
      format: zodTextFormat(incidentCapsuleSchema, "incident_capsule"),
    },
  });

  if (!response.output_parsed) {
    throw new Error("OpenAI returned no structured incident capsule");
  }
  const capsule = validateCapsuleCitations(
    response.output_parsed,
    input.evidence,
  );

  return {
    capsule,
    receipt: {
      provider: "OpenAI",
      model,
      responseId: response.id,
      inputTokens: response.usage?.input_tokens ?? null,
      outputTokens: response.usage?.output_tokens ?? null,
    },
  };
}
