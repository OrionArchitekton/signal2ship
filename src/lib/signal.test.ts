import { describe, expect, it } from "vitest";

import {
  buildDispatchIssue,
  buildEvidenceQuery,
  incidentCapsuleSchema,
  validateCapsuleCitations,
} from "./signal";

describe("Signal2Ship core seam", () => {
  it("builds a bounded, support-specific evidence query", () => {
    const query = buildEvidenceQuery(
      "After today's deploy, checkout returns 500 when a customer applies a discount code.",
    );

    expect(query).toContain("checkout returns 500");
    expect(query).toContain("status");
    expect(query.length).toBeLessThanOrEqual(500);
  });

  it("routes a Stripe incident toward first-party payment evidence", () => {
    const query = buildEvidenceQuery(
      "Stripe checkout returned 500 and created a new PaymentIntent on retry.",
    );

    expect(query).toContain("PaymentIntent");
    expect(query).toContain("idempotency");
    expect(query).toContain("site:docs.stripe.com");
  });

  it("keeps facts and hypotheses structurally separate", () => {
    const capsule = incidentCapsuleSchema.parse({
      headline: "Checkout discount failures began after a release",
      severity: "high",
      confidence: "medium",
      diagnosis:
        "Recent release evidence points to a discount validation regression.",
      facts: [
        {
          claim: "The customer reports HTTP 500 after applying a discount.",
          evidenceUrl: "https://status.example.com/incidents/checkout",
          evidenceTitle: "Checkout incident",
        },
      ],
      hypotheses: ["A new discount validation path throws on legacy coupons."],
      nextTest: "Replay a legacy coupon against the current checkout build.",
      acceptanceCriteria: [
        "Legacy coupons return a successful checkout response.",
      ],
      customerReply:
        "We reproduced the checkout failure and are validating a targeted fix.",
    });

    expect(capsule.facts).toHaveLength(1);
    expect(capsule.hypotheses).toHaveLength(1);
  });

  it("creates a stable, evidence-bearing GitHub issue preview", () => {
    const input = {
      signal: "Checkout returns 500 with a legacy coupon.",
      capsule: incidentCapsuleSchema.parse({
        headline: "Legacy coupon checkout regression",
        severity: "high",
        confidence: "high",
        diagnosis: "A current checkout regression affects legacy coupons.",
        facts: [
          {
            claim: "A public incident reports checkout errors.",
            evidenceUrl: "https://status.example.com/checkout",
            evidenceTitle: "Checkout status",
          },
        ],
        hypotheses: ["Coupon normalization changed."],
        nextTest: "Replay legacy coupon FIX20.",
        acceptanceCriteria: ["FIX20 completes checkout without HTTP 500."],
        customerReply: "We found the regression and are testing the fix.",
      }),
    };

    const first = buildDispatchIssue(input);
    const second = buildDispatchIssue(input);

    expect(first).toEqual(second);
    expect(first.title).toContain("[high]");
    expect(first.body).toContain("https://status.example.com/checkout");
    expect(first.body).toContain("Checkout returns 500");
  });

  it("fails closed when a generated fact cites anything outside the retrieved evidence", () => {
    const evidence = [
      {
        title: "Checkout status",
        url: "https://status.example.com/checkout",
        excerpt: "Checkout errors are under investigation.",
      },
    ];
    const capsule = incidentCapsuleSchema.parse({
      headline: "Checkout failures are being investigated",
      severity: "high",
      confidence: "medium",
      diagnosis:
        "The retrieved status evidence confirms errors but not the root cause.",
      facts: [
        {
          claim: "An incident is under investigation.",
          evidenceUrl: "https://invented.example.com/incident",
          evidenceTitle: "Invented incident",
        },
      ],
      hypotheses: ["A recent checkout change may be involved."],
      nextTest: "Correlate failed request IDs with the latest deployment.",
      acceptanceCriteria: ["A failed request produces no duplicate charge."],
      customerReply: "We are investigating the reported checkout errors.",
    });

    expect(() => validateCapsuleCitations(capsule, evidence)).toThrow(
      "outside the retrieved evidence",
    );
  });
});
