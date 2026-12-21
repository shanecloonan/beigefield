import { applyDeskEmailCopy, authorizeEmailRequest } from "@/lib/email";
import { sendEmailBurst } from "@/lib/email-burst";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function POST(request: Request) {
  if (!authorizeEmailRequest(request)) {
    return json(
      {
        ok: false,
        error: "This endpoint requires Authorization: Bearer <EMAIL_API_SECRET> or an x-api-key header.",
      },
      401,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "The message could not be read. Nothing was sent." }, 400);
  }

  const result = await sendEmailBurst(applyDeskEmailCopy(body, request));
  if (result.ok) return json(result, 200);
  if (result.results && (result.sent ?? 0) === 0) return json(result, 502);
  return json(result, 400);
}
