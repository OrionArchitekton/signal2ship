# Signal2Ship Specification

## Product promise

Signal2Ship helps a support-to-engineering team turn one messy customer
complaint into a sourced incident diagnosis and an approved engineering
handoff in under a minute.

The product is not a support chatbot and does not claim to patch code. It
creates a traceable evidence-to-action capsule.

## Canonical terms

- **Signal**: the original customer complaint.
- **Evidence**: current public sources returned by Octen.
- **Incident capsule**: OpenAI's structured synthesis of the signal and evidence.
- **Dispatch**: the explicitly approved GitHub issue created through Composio.

## Scenario 1: Investigate a signal

Given a customer complaint, Signal2Ship builds a bounded research query and
uses Octen to retrieve current evidence. OpenAI then produces an incident
capsule containing a plain-language diagnosis, severity, confidence, facts,
hypotheses, the next verification step, acceptance criteria, and a
customer-safe response.

Acceptance criteria:

- The signal is length-bounded before any paid call.
- At least one cited evidence item is present in a successful live result.
- Every diagnosis fact cites a URL from the retrieved evidence set.
- Facts and hypotheses remain separate.
- Severity and confidence use a closed vocabulary.
- The response identifies whether Octen and OpenAI were live.

## Scenario 2: Preview the handoff

The incident capsule is converted into a deterministic GitHub issue preview.
The operator sees the exact title and body before any external write.

Acceptance criteria:

- The destination repository is server-configured.
- The preview includes evidence links and the original signal.
- The complete destination, title, and body are bound to a visible preview hash.
- Previewing never calls Composio.

## Scenario 3: Approve and dispatch

After a visible approval, Signal2Ship asks Composio to create one GitHub issue
and returns the resulting issue number and URL.

Acceptance criteria:

- An unapproved request is rejected.
- Dispatch accepts only the server-staged plan for the current local operator
  session, never a client-supplied capsule.
- The same capsule produces a stable dispatch key.
- Concurrent approval requests share one in-flight external operation.
- A successful result includes the real issue URL.
- Failures are shown as failures and are never replaced with a fake success.

## Scenario 4: Judge the proof chain

The main screen shows Signal, Evidence, Diagnosis, and Dispatch as one visual
timeline. Each diagnosis fact exposes the supporting source.

Acceptance criteria:

- The default signal is prefilled for a sub-60-second demo.
- The live/captured status of every integration is visible.
- The judge can identify the customer problem, the current evidence, and the
  executed engineering action without reading implementation details.

## Test seam decision

Use two narrow seams: pure signal/citation/payload transformations, plus the
session-bound staged-dispatch state transition. The production build covers the
Next.js boundary. This exercises provenance and at-most-once dispatch without
mocking the whole application.
