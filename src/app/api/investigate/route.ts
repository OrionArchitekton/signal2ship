import { randomUUID } from "node:crypto";

import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { analyzeSignal } from "@/lib/analyze";
import {
  assertInvestigationBudget,
  SESSION_COOKIE,
  stageInvestigation,
} from "@/lib/investigation-store";
import { searchEvidence } from "@/lib/octen";
import { assertLocalSameOrigin } from "@/lib/request-guard";
import { normalizeSignal } from "@/lib/signal";

export const runtime = "nodejs";

const requestSchema = z.object({
  signal: z.string().min(20).max(1200),
});

export async function POST(request: NextRequest) {
  try {
    assertLocalSameOrigin(request);
    assertInvestigationBudget();
    const parsed = requestSchema.parse(await request.json());
    const signal = normalizeSignal(parsed.signal);
    if (signal.length < 20) {
      throw new Error("Signal must contain at least 20 non-whitespace characters");
    }
    const octen = await searchEvidence(signal);
    const openai = await analyzeSignal({ signal, evidence: octen.evidence });
    const sessionId =
      request.cookies.get(SESSION_COOKIE)?.value ?? randomUUID();
    const staged = stageInvestigation({
      signal,
      capsule: openai.capsule,
      sessionId,
    });

    const response = NextResponse.json({
      signal,
      evidence: octen.evidence,
      capsule: openai.capsule,
      investigationId: staged.investigationId,
      preview: staged.preview,
      receipts: {
        octen: octen.receipt,
        openai: openai.receipt,
      },
    });
    response.cookies.set(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: 10 * 60,
    });
    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Investigation failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
