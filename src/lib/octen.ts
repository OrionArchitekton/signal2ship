import { buildEvidenceQuery, evidenceSchema, type Evidence } from "./signal";

type OctenResult = {
  title?: string;
  url?: string;
  highlight?: string;
  full_content?: string;
};

type OctenResponse = {
  code?: number;
  msg?: string;
  request_id?: string;
  data?: {
    search_results?: Array<{
      results?: OctenResult[];
    }>;
  };
  meta?: {
    latency?: number;
    usage?: {
      num_search_queries?: number;
      full_content_tokens?: number;
    };
  };
};

export async function searchEvidence(signal: string): Promise<{
  evidence: Evidence[];
  receipt: {
    provider: "Octen AI";
    endpoint: "broad-search";
    requestId: string | null;
    latencyMs: number | null;
    queryCount: number | null;
  };
}> {
  const apiKey = process.env.OCTEN_API_KEY;
  if (!apiKey) {
    throw new Error("OCTEN_API_KEY is not configured");
  }

  const response = await fetch("https://api.octen.ai/broad-search", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      query: buildEvidenceQuery(signal),
      max_queries: 4,
      search_options: {
        count: 4,
        highlight: { enable: true, max_tokens: 180 },
        full_content: { enable: false },
        safesearch: "strict",
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const payload = (await response.json()) as OctenResponse;
  if (!response.ok || payload.code !== 0) {
    throw new Error(
      `Octen search failed (${response.status}): ${payload.msg ?? "unknown error"}`,
    );
  }

  const unique = new Map<string, Evidence>();
  for (const group of payload.data?.search_results ?? []) {
    for (const result of group.results ?? []) {
      const candidate = evidenceSchema.safeParse({
        title: result.title,
        url: result.url,
        excerpt: result.highlight ?? result.full_content,
      });
      if (candidate.success && !unique.has(candidate.data.url)) {
        unique.set(candidate.data.url, candidate.data);
      }
      if (unique.size >= 6) break;
    }
    if (unique.size >= 6) break;
  }

  const evidence = [...unique.values()];
  if (evidence.length === 0) {
    throw new Error("Octen returned no usable cited evidence");
  }

  return {
    evidence,
    receipt: {
      provider: "Octen AI",
      endpoint: "broad-search",
      requestId: payload.request_id ?? null,
      latencyMs: payload.meta?.latency ?? null,
      queryCount: payload.meta?.usage?.num_search_queries ?? null,
    },
  };
}
