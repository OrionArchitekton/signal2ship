import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

type ComposioIssueData = {
  html_url?: string;
  number?: number;
  title?: string;
};

type ComposioResult = {
  successful?: boolean;
  data?: ComposioIssueData | { data?: ComposioIssueData };
  error?: { message?: string } | string;
};

export function getDispatchTarget() {
  return {
    owner: process.env.DISPATCH_GITHUB_OWNER ?? "OrionArchitekton",
    repo: process.env.DISPATCH_GITHUB_REPO ?? "signal2ship",
  };
}

export async function dispatchGitHubIssue(input: {
  title: string;
  body: string;
}): Promise<{ url: string; number: number | null; title: string }> {
  const { owner, repo } = getDispatchTarget();
  const binary = process.env.COMPOSIO_BIN ?? "/home/orion/.composio/composio";

  const { stdout } = await run(
    binary,
    [
      "execute",
      "GITHUB_CREATE_AN_ISSUE",
      "--data",
      JSON.stringify({
        owner,
        repo,
        title: input.title,
        body: input.body,
      }),
    ],
    { timeout: 20_000, maxBuffer: 1_000_000 },
  );

  const parsed = JSON.parse(stdout) as ComposioResult;
  if (!parsed.successful) {
    const detail =
      typeof parsed.error === "string"
        ? parsed.error
        : parsed.error?.message ?? "unknown error";
    throw new Error(`Composio dispatch failed: ${detail}`);
  }

  const raw =
    parsed.data && "data" in parsed.data && parsed.data.data
      ? parsed.data.data
      : (parsed.data as ComposioIssueData | undefined);
  if (!raw?.html_url) {
    throw new Error("Composio succeeded without returning an issue URL");
  }

  return {
    url: raw.html_url,
    number: raw.number ?? null,
    title: raw.title ?? input.title,
  };
}
