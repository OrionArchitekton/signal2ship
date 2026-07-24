# Signal2Ship

> Turn one messy customer complaint into live-sourced incident evidence and,
> after human approval, dispatch a reviewable engineering issue.

Signal2Ship is a support-to-engineering proof chain built for the OpenAI ×
Start2 × Zendesk Hackathon. It retrieves current public evidence with Octen,
uses the OpenAI API to separate facts from hypotheses and produce a structured
incident capsule, then shows the exact GitHub issue before Composio can create
it.

## The 60-second demo

1. Start with the prefilled complaint about duplicate checkout charges.
2. Select **Investigate signal** to run Octen Broad Search and OpenAI analysis.
3. Inspect cited evidence, severity, confidence, facts, hypotheses, and the next
   verification step.
4. Review the generated GitHub issue title and body.
5. Check the explicit approval box, then dispatch it through Composio.

The visible flow is:

`Signal → Evidence → Diagnosis → Approved dispatch`

## Why it matters

Customer reports often lose context while moving from support to engineering.
Signal2Ship preserves the original complaint, current sources, the model's
reasoning boundaries, acceptance criteria, and the final engineering action in
one reviewable artifact. It is deliberately not a chatbot and does not claim to
patch code.

## Integrations and proof

| Tool | Role | Verified state |
| --- | --- | --- |
| OpenAI Codex | Built and validated the prototype during the event | Used for the build |
| Octen AI | Retrieves current public evidence with Broad Search | Live request succeeded (`20260724004240534FC8E0ZZKS0`) |
| OpenAI API | Produces the structured incident capsule with the Responses API | Live `gpt-5.6-luna` response succeeded (`resp_07236ccf175fd26f016a62b502560c819ab2206561d8a2f9b2`) |
| Composio | Creates the GitHub issue through the connected GitHub account | Connection and action dry-run verified; the real write remains human-gated |

The UI reports integration failures as failures. It does not substitute fixture
data for a failed live call.

## Run locally

Prerequisites:

- Node.js and `pnpm`
- Doppler CLI authenticated for `openai-hack-codex-ledger/prd` and
  `openai-start2-zendesk-hack/prd`
- Composio CLI authenticated with the GitHub connection

Install dependencies:

```bash
pnpm install
```

Run with both Doppler projects without printing or copying secrets:

```bash
doppler run --project openai-hack-codex-ledger --config prd -- \
  doppler run --project openai-start2-zendesk-hack --config prd -- \
  env OPENAI_MODEL=gpt-5.6-luna \
      DISPATCH_ENABLED=true \
      DISPATCH_GITHUB_OWNER=OrionArchitekton \
      DISPATCH_GITHUB_REPO=signal2ship \
      pnpm dev -- --hostname 127.0.0.1 --port 3001
```

Open [http://localhost:3001](http://localhost:3001).

`DISPATCH_ENABLED` is intentionally explicit. Provider calls are loopback-only,
the server fixes the GitHub owner and repository, and Composio consumes only a
one-time session-bound plan whose complete payload hash is visible at approval.

## Verify

```bash
pnpm verify
```

This runs lint, TypeScript checks, Vitest, and the production build.

## Hackathon tools

- OpenAI Codex
- OpenAI API
- Composio
- Octen AI
