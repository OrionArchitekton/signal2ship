import { createHash } from "node:crypto";

import { z } from "zod";

export const evidenceSchema = z.object({
  title: z.string().min(1).max(200),
  url: z.string().url(),
  excerpt: z.string().min(1).max(1200),
});

export const incidentCapsuleSchema = z.object({
  headline: z.string().min(8).max(120),
  severity: z.enum(["low", "medium", "high", "critical"]),
  confidence: z.enum(["low", "medium", "high"]),
  diagnosis: z.string().min(20).max(700),
  facts: z
    .array(
      z.object({
        claim: z.string().min(8).max(300),
        evidenceUrl: z.string().min(1).max(500),
        evidenceTitle: z.string().min(1).max(200),
      }),
    )
    .min(1)
    .max(5),
  hypotheses: z.array(z.string().min(8).max(300)).min(1).max(4),
  nextTest: z.string().min(8).max(400),
  acceptanceCriteria: z.array(z.string().min(8).max(240)).min(1).max(5),
  customerReply: z.string().min(12).max(600),
});

export type Evidence = z.infer<typeof evidenceSchema>;
export type IncidentCapsule = z.infer<typeof incidentCapsuleSchema>;

export function validateCapsuleCitations(
  capsule: IncidentCapsule,
  evidence: Evidence[],
): IncidentCapsule {
  const retrievedUrls = new Set(evidence.map((item) => item.url));
  const unsupported = capsule.facts.find(
    (fact) => !retrievedUrls.has(fact.evidenceUrl),
  );
  if (unsupported) {
    throw new Error(
      `OpenAI cited a URL outside the retrieved evidence: ${unsupported.evidenceUrl}`,
    );
  }
  return capsule;
}

export function normalizeSignal(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 1200);
}

export function buildEvidenceQuery(signal: string): string {
  const compact = normalizeSignal(signal).slice(0, 360);
  const sourceHint = /\b(stripe|paymentintent)\b/i.test(compact)
    ? "Stripe PaymentIntent idempotency retry duplicate charge official documentation site:docs.stripe.com"
    : "current status incident release notes official documentation";
  return `${compact} ${sourceHint}`.slice(0, 500);
}

export function buildDispatchIssue(input: {
  signal: string;
  capsule: IncidentCapsule;
}) {
  const { capsule } = input;
  const facts = capsule.facts
    .map(
      (fact) =>
        `- ${fact.claim} ([${fact.evidenceTitle}](${fact.evidenceUrl}))`,
    )
    .join("\n");
  const hypotheses = capsule.hypotheses
    .map((hypothesis) => `- ${hypothesis}`)
    .join("\n");
  const acceptance = capsule.acceptanceCriteria
    .map((criterion) => `- [ ] ${criterion}`)
    .join("\n");

  const body = `## Customer signal

> ${normalizeSignal(input.signal)}

## Evidence-backed diagnosis

**Severity:** ${capsule.severity}  
**Confidence:** ${capsule.confidence}

${capsule.diagnosis}

### Verified facts

${facts}

### Hypotheses to test

${hypotheses}

### Next test

${capsule.nextTest}

### Acceptance criteria

${acceptance}

### Customer-safe response

${capsule.customerReply}

---
Dispatched from Signal2Ship after explicit human approval.`;

  const dispatchKey = createHash("sha256")
    .update(`${capsule.headline}\n${body}`)
    .digest("hex")
    .slice(0, 16);

  return {
    title: `[${capsule.severity}] ${capsule.headline}`,
    body,
    dispatchKey,
  };
}
