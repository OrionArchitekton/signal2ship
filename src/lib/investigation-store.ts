import { createHash, randomUUID } from "node:crypto";

import {
  dispatchGitHubIssue,
  getDispatchTarget,
} from "./composio";
import {
  buildDispatchIssue,
  type IncidentCapsule,
} from "./signal";

type DispatchResult = Awaited<ReturnType<typeof dispatchGitHubIssue>>;
type DispatchExecutor = (
  input: { title: string; body: string },
) => Promise<DispatchResult>;

type StagedInvestigation = {
  sessionId: string;
  expiresAt: number;
  previewHash: string;
  issue: ReturnType<typeof buildDispatchIssue>;
  operation?: Promise<DispatchResult>;
};

const stagedInvestigations = new Map<string, StagedInvestigation>();
const investigationAttempts: number[] = [];
const PLAN_TTL_MS = 10 * 60 * 1000;
const MAX_INVESTIGATIONS_PER_WINDOW = 20;

export const SESSION_COOKIE = "signal2ship_session";

export function assertInvestigationBudget(now = Date.now()) {
  const cutoff = now - PLAN_TTL_MS;
  while (
    investigationAttempts.length > 0 &&
    investigationAttempts[0] < cutoff
  ) {
    investigationAttempts.shift();
  }
  if (investigationAttempts.length >= MAX_INVESTIGATIONS_PER_WINDOW) {
    throw new Error("Live investigation budget reached; try again shortly");
  }
  investigationAttempts.push(now);
}

export function stageInvestigation(input: {
  signal: string;
  capsule: IncidentCapsule;
  sessionId: string;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  for (const [id, staged] of stagedInvestigations) {
    if (staged.expiresAt < now) stagedInvestigations.delete(id);
  }

  const issue = buildDispatchIssue(input);
  const target = getDispatchTarget();
  const previewHash = createHash("sha256")
    .update(
      `${target.owner}/${target.repo}\n${issue.title}\n${issue.body}`,
    )
    .digest("hex")
    .slice(0, 16);
  const investigationId = randomUUID();

  stagedInvestigations.set(investigationId, {
    sessionId: input.sessionId,
    expiresAt: now + PLAN_TTL_MS,
    previewHash,
    issue,
  });

  return {
    investigationId,
    preview: {
      owner: target.owner,
      repo: target.repo,
      title: issue.title,
      body: issue.body,
      hash: previewHash,
    },
  };
}

export async function dispatchStagedInvestigation(
  input: {
    investigationId: string;
    previewHash: string;
    sessionId: string;
    now?: number;
  },
  execute: DispatchExecutor = dispatchGitHubIssue,
) {
  const staged = stagedInvestigations.get(input.investigationId);
  if (!staged) {
    throw new Error("Investigation is missing or expired");
  }
  if (staged.expiresAt < (input.now ?? Date.now())) {
    stagedInvestigations.delete(input.investigationId);
    throw new Error("Investigation is missing or expired");
  }
  if (staged.sessionId !== input.sessionId) {
    throw new Error("Investigation does not belong to this operator session");
  }
  if (staged.previewHash !== input.previewHash) {
    throw new Error("Approved preview no longer matches the staged action");
  }

  const reused = Boolean(staged.operation);
  staged.operation ??= execute(staged.issue);
  const result = await staged.operation;

  return {
    ...result,
    dispatchKey: staged.issue.dispatchKey,
    reused,
  };
}
