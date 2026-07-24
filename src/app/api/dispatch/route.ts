import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import {
  dispatchStagedInvestigation,
  SESSION_COOKIE,
} from "@/lib/investigation-store";
import { assertLocalSameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";

const requestSchema = z.object({
  approved: z.literal(true),
  investigationId: z.string().uuid(),
  previewHash: z.string().length(16),
});

export async function POST(request: NextRequest) {
  try {
    assertLocalSameOrigin(request);
    if (process.env.DISPATCH_ENABLED !== "true") {
      return NextResponse.json(
        { error: "Live dispatch is disabled on this host" },
        { status: 403 },
      );
    }

    const parsed = requestSchema.parse(await request.json());
    const sessionId = request.cookies.get(SESSION_COOKIE)?.value;
    if (!sessionId) {
      throw new Error("Operator session is missing or expired");
    }
    const result = await dispatchStagedInvestigation({
      investigationId: parsed.investigationId,
      previewHash: parsed.previewHash,
      sessionId,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Dispatch failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
