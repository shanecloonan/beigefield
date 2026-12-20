"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CopyButton } from "@/components/ton/copy-button";

type ProviderChoice = "auto" | "brevo" | "mailjet" | "resend";
type BodyKind = "text" | "html";

type ProviderLimit = {
  configured: boolean;
  freeDaily: number;
  safeCap: number;
  sentToday: number;
  remaining: number;
};

type EmailStatus = {
  ok: true;
  brevo: boolean;
  mailjet: boolean;
  resend: boolean;
  limits: {
    brevo: ProviderLimit;
    mailjet: ProviderLimit;
    resend: ProviderLimit;
    combined: {
      freeDaily: number;
      safeCap: number;
      sentToday: number;
      remaining: number;
    };
  };
  day: string;
  dayTimezone: string;
  tracking: "supabase" | "memory";
  fromAddress: string | null;
  fromName: string | null;
  authRequired: boolean;
};

type RecipientResult = {
  to: string;
  sent: boolean;
  failed: boolean;
  provider: "brevo" | "mailjet" | "resend" | null;
  messageId: string | null;
  error: string | null;
};

type SendResponse = {
  ok: boolean;
  error?: string;
  results?: RecipientResult[];
  sent?: number;
  failed?: number;
};

function parseStatus(value: unknown): EmailStatus | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<EmailStatus>;
  if (row.ok !== true || !row.limits) return null;
  return row as EmailStatus;
}

function originBase(): string {
  if (typeof window === "undefined") return "";
  return window.location.origin;
}

export function EmailDesk() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [provider, setProvider] = useState<ProviderChoice>("auto");
  const [recipients, setRecipients] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyKind, setBodyKind] = useState<BodyKind>("text");
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [fromName, setFromName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [results, setResults] = useState<RecipientResult[]>([]);
  const [origin, setOrigin] = useState("");

  async function refreshStatus() {
    try {
      const response = await fetch("/api/email/status", { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = parseStatus(payload);
      if (!parsed) {
        setStatusError("Provider status could not be read.");
        return;
      }
      setStatus(parsed);
      setStatusError(null);
    } catch {
      setStatusError("Provider status could not be read.");
    }
  }

  useEffect(() => {
    setOrigin(originBase());
    void refreshStatus();
  }, []);

  const curlExample = useMemo(() => {
    const base = origin || "https://www.beigefield.com";
    const auth = status?.authRequired
      ? ` \\\n  -H "Authorization: Bearer $EMAIL_API_SECRET"`
      : "";
    return `curl -sS -X POST ${base}/api/email/send \\
  -H "Content-Type: application/json"${auth} \\
  -d '{
    "to": ["ada@example.com", "alan@example.com"],
    "subject": "Hello from Beigefield",
    "text": "Sent through /api/email/send",
    "provider": "auto"
  }'`;
  }, [origin, status?.authRequired]);

  const nodeExample = useMemo(() => {
    const base = origin || "https://www.beigefield.com";
    const authLine = status?.authRequired
      ? `    Authorization: \`Bearer \${process.env.EMAIL_API_SECRET}\`,\n`
      : "";
    return `const response = await fetch("${base}/api/email/send", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
${authLine}  },
  body: JSON.stringify({
    to: "ada@example.com",
    subject: "Hello from Beigefield",
    html: "<p>Sent through /api/email/send</p>",
    provider: "auto",
  }),
});
console.log(await response.json());`;
  }, [origin, status?.authRequired]);

  const pythonExample = useMemo(() => {
    const base = origin || "https://www.beigefield.com";
    const auth = status?.authRequired
      ? `headers["Authorization"] = f"Bearer {os.environ['EMAIL_API_SECRET']}"\n`
      : "";
    return `import json, os, urllib.request

headers = {"Content-Type": "application/json"}
${auth}payload = {
    "to": ["ada@example.com"],
    "subject": "Hello from Beigefield",
    "text": "Sent through /api/email/send",
    "provider": "auto",
}
request = urllib.request.Request(
    "${base}/api/email/send",
    data=json.dumps(payload).encode(),
    headers=headers,
    method="POST",
)
print(urllib.request.urlopen(request).read().decode())`;
  }, [origin, status?.authRequired]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setNotice(null);

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;

    try {
      const response = await fetch("/api/email/send", {
        method: "POST",
        headers,
        body: JSON.stringify({
          to: recipients,
          subject,
          text: bodyKind === "text" ? body : undefined,
          html: bodyKind === "html" ? body : undefined,
          replyTo: replyTo.trim() || undefined,
          fromName: fromName.trim() || undefined,
          provider,
        }),
      });
      const payload = (await response.json()) as SendResponse;
      setResults(payload.results ?? []);
      if (!response.ok || !payload.ok) {
        setNotice(payload.error || "Nothing was sent.");
      } else {
        setNotice(
          payload.failed
            ? `Sent ${payload.sent ?? 0}, failed ${payload.failed}.`
            : `Sent ${payload.sent ?? 0}.`,
        );
      }
      await refreshStatus();
    } catch {
      setNotice("The send request did not answer.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <section className="ton-section" id="status" aria-labelledby="status-title">
        <h2 id="status-title">Providers</h2>
        <p className="ton-section-copy">
          Free tiers are Brevo 300/day, Mailjet 200/day, and Resend 100/day.
          This desk stops one send early: Brevo 299/day, Mailjet 199/day,
          Resend 99/day, 597/day combined. Counts use the UTC day
          {status ? ` (${status.day} ${status.dayTimezone})` : ""}.
        </p>
        {statusError ? <p className="ton-error">{statusError}</p> : null}
        <div className="email-badges">
          <StatusBadge
            name="Brevo"
            ready={status?.brevo ?? false}
            limit={status?.limits.brevo}
            fallbackCap={299}
            fallbackFree={300}
          />
          <StatusBadge
            name="Mailjet"
            ready={status?.mailjet ?? false}
            limit={status?.limits.mailjet}
            fallbackCap={199}
            fallbackFree={200}
          />
          <StatusBadge
            name="Resend"
            ready={status?.resend ?? false}
            limit={status?.limits.resend}
            fallbackCap={99}
            fallbackFree={100}
          />
          <article className="email-badge">
            <p className="ton-kicker">Combined</p>
            <p className="email-badge-cap">597/day safe</p>
            <p className="ton-hint">
              Free tier 600/day.{" "}
              {status
                ? `${status.limits.combined.sentToday} sent, ${status.limits.combined.remaining} left today.`
                : "Waiting for status."}
            </p>
          </article>
        </div>
        <p className="ton-hint">
          {status
            ? `Default sender ${status.fromAddress ?? "is not set"}${
                status.fromName ? ` · ${status.fromName}` : ""
              }. API secret ${status.authRequired ? "is required for scripts" : "is off"}. Counts are tracked in ${
                status.tracking === "supabase" ? "Supabase" : "this server process"
              }.`
            : "Reading provider status."}
        </p>
      </section>

      <section className="ton-section" id="compose" aria-labelledby="compose-title">
        <h2 id="compose-title">Compose</h2>
        <form className="ton-form" onSubmit={(event) => void onSubmit(event)}>
          <div className="ton-field">
            <span>Provider</span>
            <div className="ton-choice" role="group" aria-label="Provider">
              {(["auto", "brevo", "mailjet", "resend"] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  className="ton-button ton-button-quiet ton-button-tiny"
                  aria-pressed={provider === choice}
                  onClick={() => setProvider(choice)}
                >
                  {choice === "auto"
                    ? "Auto"
                    : choice === "brevo"
                      ? "Brevo"
                      : choice === "mailjet"
                        ? "Mailjet"
                        : "Resend"}
                </button>
              ))}
            </div>
          </div>
          <label className="ton-field">
            <span>Recipients</span>
            <textarea
              name="to"
              value={recipients}
              onChange={(event) => setRecipients(event.target.value)}
              placeholder="ada@example.com, alan@example.com"
              required
            />
          </label>
          <label className="ton-field">
            <span>Subject</span>
            <input
              name="subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              required
            />
          </label>
          <div className="ton-field">
            <span>Body</span>
            <div className="ton-choice" role="group" aria-label="Body format">
              <button
                type="button"
                className="ton-button ton-button-quiet ton-button-tiny"
                aria-pressed={bodyKind === "text"}
                onClick={() => setBodyKind("text")}
              >
                Plain text
              </button>
              <button
                type="button"
                className="ton-button ton-button-quiet ton-button-tiny"
                aria-pressed={bodyKind === "html"}
                onClick={() => setBodyKind("html")}
              >
                HTML
              </button>
            </div>
            <textarea
              name="body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={bodyKind === "html" ? "<p>Hello</p>" : "Hello"}
              required
            />
          </div>
          <label className="ton-field">
            <span>Reply-to</span>
            <input
              name="replyTo"
              type="email"
              value={replyTo}
              onChange={(event) => setReplyTo(event.target.value)}
              placeholder="Optional"
            />
          </label>
          <label className="ton-field">
            <span>Sender name</span>
            <input
              name="fromName"
              value={fromName}
              onChange={(event) => setFromName(event.target.value)}
              placeholder="Optional"
            />
          </label>
          {status?.authRequired ? (
            <label className="ton-field">
              <span>API key</span>
              <input
                name="apiKey"
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="Optional on this page"
                autoComplete="off"
              />
            </label>
          ) : null}
          <div className="ton-submit">
            <button className="ton-button" type="submit" disabled={sending}>
              {sending ? "Sending" : "Send"}
            </button>
          </div>
        </form>
        {notice ? <p className={results.some((row) => row.failed) ? "ton-error" : "ton-good"}>{notice}</p> : null}
        {results.length > 0 ? (
          <ol className="email-log">
            {results.map((row) => (
              <li key={`${row.to}-${row.messageId ?? row.error ?? "result"}`}>
                <span className="ton-mono">{row.to}</span>
                {" · "}
                {row.sent ? "sent" : "failed"}
                {row.provider ? ` · ${row.provider}` : ""}
                {row.messageId ? ` · ${row.messageId}` : ""}
                {row.error ? ` · ${row.error}` : ""}
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <section className="ton-section" id="script" aria-labelledby="script-title">
        <h2 id="script-title">Send from a script</h2>
        <p className="ton-section-copy">
          POST <span className="ton-mono">/api/email/send</span> with{" "}
          <span className="ton-mono">to</span>, <span className="ton-mono">subject</span>, and{" "}
          <span className="ton-mono">text</span> or <span className="ton-mono">html</span>.
          Status is at <span className="ton-mono">GET /api/email/status</span>.
        </p>
        <ScriptBlock label="curl" value={curlExample} />
        <ScriptBlock label="Node" value={nodeExample} />
        <ScriptBlock label="Python" value={pythonExample} />
      </section>
    </>
  );
}

function StatusBadge({
  name,
  ready,
  limit,
  fallbackCap,
  fallbackFree,
}: {
  name: string;
  ready: boolean;
  limit?: ProviderLimit;
  fallbackCap: number;
  fallbackFree: number;
}) {
  const cap = limit?.safeCap ?? fallbackCap;
  const free = limit?.freeDaily ?? fallbackFree;
  return (
    <article className="email-badge" data-ready={ready ? "yes" : "no"}>
      <p className="ton-kicker">{name}</p>
      <p className="email-badge-cap">{cap}/day safe</p>
      <p className="ton-hint">
        {ready ? "Configured" : "Not configured"} · free tier {free}/day
        {limit ? ` · ${limit.sentToday} sent, ${limit.remaining} left` : ""}
      </p>
    </article>
  );
}

function ScriptBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="ton-source">
      <div className="ton-step-head">
        <p className="ton-kicker">{label}</p>
        <CopyButton value={value} />
      </div>
      <pre className="ton-code">{value}</pre>
    </div>
  );
}
