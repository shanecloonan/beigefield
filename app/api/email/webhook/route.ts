import { applyResendWebhookEvent, verifyResendWebhookSignature } from "@/lib/email-delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function POST(request: Request) {
  const payload = await request.text();
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim() ?? "";

  if (secret) {
    const verified = verifyResendWebhookSignature({
      payload,
      secret,
      svixId: request.headers.get("svix-id"),
      svixTimestamp: request.headers.get("svix-timestamp"),
      svixSignature: request.headers.get("svix-signature"),
    });
    if (!verified) {
      return json({ ok: false, error: "The Resend webhook signature could not be verified." }, 401);
    }
  }

  let parsed: unknown;
  try {
    parsed = payload ? (JSON.parse(payload) as unknown) : null;
  } catch {
    return json({ ok: false, error: "The webhook payload could not be read." }, 400);
  }

  const result = await applyResendWebhookEvent(parsed);
  if (!result.ok) return json(result, 502);
  return json(result);
}
