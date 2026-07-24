"use client";

import { useMemo, useState } from "react";

import type { Evidence, IncidentCapsule } from "@/lib/signal";

const DEFAULT_SIGNAL =
  "After today's Stripe checkout deploy, three customers say they were charged twice when checkout showed a 500 and they clicked Pay again. Logs show a new PaymentIntent on each retry.";

type Investigation = {
  investigationId: string;
  signal: string;
  evidence: Evidence[];
  capsule: IncidentCapsule;
  preview: {
    owner: string;
    repo: string;
    title: string;
    body: string;
    hash: string;
  };
  receipts: {
    octen: {
      requestId: string | null;
      latencyMs: number | null;
      queryCount: number | null;
    };
    openai: {
      model: string;
      responseId: string;
      inputTokens: number | null;
      outputTokens: number | null;
    };
  };
};

type Dispatch = {
  url: string;
  number: number | null;
  dispatchKey: string;
  reused: boolean;
};

export function Signal2Ship() {
  const [signal, setSignal] = useState(DEFAULT_SIGNAL);
  const [investigation, setInvestigation] = useState<Investigation | null>(null);
  const [dispatch, setDispatch] = useState<Dispatch | null>(null);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState<"investigate" | "dispatch" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stage = dispatch ? 4 : investigation ? 3 : busy ? 2 : 1;
  const factsSupported = useMemo(
    () => {
      if (!investigation) return 0;
      return investigation.capsule.facts.filter((fact) =>
        investigation.evidence.some((item) => item.url === fact.evidenceUrl),
      ).length;
    },
    [investigation],
  );

  function editSignal(value: string) {
    setSignal(value);
    setInvestigation(null);
    setDispatch(null);
    setApproved(false);
    setError(null);
  }

  async function investigate() {
    setBusy("investigate");
    setError(null);
    setDispatch(null);
    setApproved(false);
    setInvestigation(null);
    try {
      const response = await fetch("/api/investigate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signal }),
      });
      const result = (await response.json()) as Investigation & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Investigation failed");
      setInvestigation(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Investigation failed");
    } finally {
      setBusy(null);
    }
  }

  async function dispatchIssue() {
    if (!investigation || !approved) return;
    setBusy("dispatch");
    setError(null);
    try {
      const response = await fetch("/api/dispatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          approved: true,
          investigationId: investigation.investigationId,
          previewHash: investigation.preview.hash,
        }),
      });
      const result = (await response.json()) as Dispatch & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Dispatch failed");
      setDispatch(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Dispatch failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Signal2Ship home">
          <span className="brand-mark">S2S</span>
          <span>Signal2Ship</span>
        </a>
        <div className="stack">
          <span>Codex</span>
          <span>OpenAI</span>
          <span>Octen</span>
          <span>Composio</span>
        </div>
        <div className="live-pill">
          <i />
          One-night build
        </div>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow">
          Customer signal <b>→</b> engineering action
        </div>
        <h1>
          Turn the complaint
          <br />
          into the <em>handoff.</em>
        </h1>
        <p>
          Signal2Ship researches the live web, separates evidence from
          hypotheses, and dispatches one reviewable engineering issue after
          human approval.
        </p>
        <div className="hero-proof">
          <span>Live sources</span>
          <span>Structured diagnosis</span>
          <span>Human-gated action</span>
        </div>
      </section>

      <section className="signal-console" aria-label="Signal investigation">
        <div className="console-head">
          <div>
            <span className="step-kicker">01 / Customer signal</span>
            <h2>What did the customer actually report?</h2>
          </div>
          <span className="char-count">{signal.length} / 1200</span>
        </div>
        <textarea
          aria-label="Customer signal"
          maxLength={1200}
          value={signal}
          disabled={busy !== null}
          onChange={(event) => editSignal(event.target.value)}
        />
        <div className="console-actions">
          <span className="privacy-note">
            Only send text you can share with Octen and OpenAI.
          </span>
          <button
            className="primary-button"
            disabled={busy !== null || signal.trim().length < 20}
            onClick={investigate}
          >
            {busy === "investigate" ? (
              <>
                <span className="spinner" /> Investigating live sources
              </>
            ) : (
              <>Investigate signal <span>↗</span></>
            )}
          </button>
        </div>
      </section>

      {error && (
        <div className="error-banner" role="alert">
          <strong>Proof chain stopped.</strong>
          <span>{error}</span>
        </div>
      )}

      <section className="pipeline" aria-label="Evidence to action pipeline">
        <div className="pipeline-track" aria-hidden="true">
          {[1, 2, 3, 4].map((number) => (
            <span
              className={number <= stage ? "track-node active" : "track-node"}
              key={number}
            />
          ))}
        </div>

        <article className="stage-card signal-card">
          <StageNumber number="01" label="Signal" active />
          <div className="signal-quote">
            “{investigation?.signal ?? signal}”
          </div>
          <div className="card-foot">
            <span className="status-dot complete" />
            Customer language preserved
          </div>
        </article>

        <article className="stage-card evidence-card">
          <StageNumber number="02" label="Evidence" active={stage >= 2} />
          {investigation ? (
            <>
              <div className="metric-row">
                <strong>{investigation.evidence.length}</strong>
                <span>current sources across multiple search angles</span>
              </div>
              <div className="source-list">
                {investigation.evidence.slice(0, 4).map((item, index) => (
                  <a href={item.url} target="_blank" rel="noreferrer" key={item.url}>
                    <b>{String(index + 1).padStart(2, "0")}</b>
                    <span>
                      <strong>{item.title}</strong>
                      <small>{new URL(item.url).hostname}</small>
                    </span>
                    <i>↗</i>
                  </a>
                ))}
              </div>
              <Receipt
                text={`Octen request ${shortId(investigation.receipts.octen.requestId)}`}
              />
            </>
          ) : (
            <EmptyState
              title="Live web, not model memory"
              body="Octen Broad Search fans the signal into current docs, incidents, and release evidence."
            />
          )}
        </article>

        <article className="stage-card diagnosis-card">
          <StageNumber number="03" label="Diagnosis" active={stage >= 3} />
          {investigation ? (
            <>
              <div className="severity-row">
                <span className={`severity ${investigation.capsule.severity}`}>
                  {investigation.capsule.severity}
                </span>
                <span className="confidence">
                  {investigation.capsule.confidence} confidence
                </span>
              </div>
              <h3>{investigation.capsule.headline}</h3>
              <p className="diagnosis-copy">
                {investigation.capsule.diagnosis}
              </p>
              <details>
                <summary>
                  {factsSupported}/{investigation.capsule.facts.length} facts
                  linked to sources
                </summary>
                <ul>
                  {investigation.capsule.facts.map((fact) => (
                    <li key={fact.claim}>
                      {fact.claim}{" "}
                      <a href={fact.evidenceUrl} target="_blank" rel="noreferrer">
                        source ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
              <div className="next-test">
                <span>Next test</span>
                {investigation.capsule.nextTest}
              </div>
              <Receipt
                text={`${investigation.receipts.openai.model} · ${shortId(investigation.receipts.openai.responseId)}`}
              />
            </>
          ) : (
            <EmptyState
              title="Facts stay separate"
              body="OpenAI returns a typed capsule with diagnosis, confidence, hypotheses, and the next verification step."
            />
          )}
        </article>

        <article className="stage-card dispatch-card">
          <StageNumber number="04" label="Dispatch" active={stage >= 4} />
          {dispatch ? (
            <div className="dispatch-success">
              <div className="success-icon">✓</div>
              <span>Dispatched through Composio</span>
              <strong>GitHub issue #{dispatch.number ?? "created"}</strong>
              <a href={dispatch.url} target="_blank" rel="noreferrer">
                Open live issue ↗
              </a>
              <small>Receipt {dispatch.dispatchKey}</small>
            </div>
          ) : investigation ? (
            <>
              <div className="preview-label">Exact action preview</div>
              <div className="issue-preview">
                <span>
                  GitHub / {investigation.preview.owner} /{" "}
                  {investigation.preview.repo}
                </span>
                <strong>{investigation.preview.title}</strong>
                <small>
                  {investigation.capsule.acceptanceCriteria.length} acceptance
                  checks · {investigation.capsule.facts.length} cited facts ·
                  hash {investigation.preview.hash}
                </small>
                <details className="payload-preview">
                  <summary>Review full issue body</summary>
                  <pre>{investigation.preview.body}</pre>
                </details>
              </div>
              <label className="approval">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(event) => setApproved(event.target.checked)}
                />
                <span>
                  <b>I reviewed this handoff</b>
                  Approve this exact destination, title, and body
                </span>
              </label>
              <button
                className="dispatch-button"
                disabled={!approved || busy !== null}
                onClick={dispatchIssue}
              >
                {busy === "dispatch" ? "Dispatching…" : "Approve & dispatch"}
              </button>
              <p className="gate-note">No autonomous write. One click, one issue.</p>
            </>
          ) : (
            <EmptyState
              title="Preview before action"
              body="Composio creates the engineering issue only after the exact payload is visible and approved."
            />
          )}
        </article>
      </section>

      <footer>
        <div>
          <strong>Signal2Ship</strong>
          <span>Built with Codex in San Francisco · July 23, 2026</span>
        </div>
        <p>Evidence before action. Humans before side effects.</p>
      </footer>
    </main>
  );
}

function StageNumber({
  number,
  label,
  active,
}: {
  number: string;
  label: string;
  active: boolean;
}) {
  return (
    <div className="stage-number">
      <span className={active ? "active" : ""}>{number}</span>
      <b>{label}</b>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty-state">
      <div className="empty-lines"><i /><i /><i /></div>
      <strong>{title}</strong>
      <p>{body}</p>
    </div>
  );
}

function Receipt({ text }: { text: string }) {
  return <div className="receipt"><span>✓</span>{text}</div>;
}

function shortId(value: string | null) {
  if (!value) return "receipt captured";
  return value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;
}
