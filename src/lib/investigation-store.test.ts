import { describe, expect, it, vi } from "vitest";

import { incidentCapsuleSchema } from "./signal";
import {
  dispatchStagedInvestigation,
  stageInvestigation,
} from "./investigation-store";

const capsule = incidentCapsuleSchema.parse({
  headline: "Checkout retries may create duplicate charges",
  severity: "high",
  confidence: "medium",
  diagnosis:
    "Retrieved payment documentation supports checking retry idempotency.",
  facts: [
    {
      claim: "Stripe documents idempotency for safe request retries.",
      evidenceUrl: "https://docs.stripe.com/api/idempotent_requests",
      evidenceTitle: "Idempotent requests",
    },
  ],
  hypotheses: ["The retry creates a second PaymentIntent."],
  nextTest: "Correlate retry attempts by cart and idempotency key.",
  acceptanceCriteria: ["One cart can produce at most one successful charge."],
  customerReply: "We are checking the duplicate charge reports now.",
});

describe("staged investigation dispatch", () => {
  it("binds one server-generated payload to its session and preview hash", async () => {
    const staged = stageInvestigation({
      signal: "Checkout returned 500 and the customer was charged twice.",
      capsule,
      sessionId: "operator-session",
    });
    const execute = vi.fn().mockResolvedValue({
      url: "https://github.com/OrionArchitekton/signal2ship/issues/1",
      number: 1,
      title: staged.preview.title,
    });

    await expect(
      dispatchStagedInvestigation(
        {
          investigationId: staged.investigationId,
          previewHash: staged.preview.hash,
          sessionId: "different-session",
        },
        execute,
      ),
    ).rejects.toThrow("session");

    const first = dispatchStagedInvestigation(
      {
        investigationId: staged.investigationId,
        previewHash: staged.preview.hash,
        sessionId: "operator-session",
      },
      execute,
    );
    const second = dispatchStagedInvestigation(
      {
        investigationId: staged.investigationId,
        previewHash: staged.preview.hash,
        sessionId: "operator-session",
      },
      execute,
    );

    await expect(first).resolves.toMatchObject({ reused: false });
    await expect(second).resolves.toMatchObject({ reused: true });
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
