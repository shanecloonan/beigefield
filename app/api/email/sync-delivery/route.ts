import { authorizeEmailDeskRequest } from "@/lib/email";
import { syncResendDelivery } from "@/lib/email-delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function POST(request: Request) {
  if (!authorizeEmailDeskRequest(request)) {
    return json(
      {
        ok: false,
        error: "This endpoint requires Authorization: Bearer <EMAIL_API_SECRET> or an x-api-key header.",
      },
      401,
    );
  }

  try {
    const result = await syncResendDelivery();
    return json(result, result.errors.length > 0 && result.synced === 0 ? 502 : 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delivery status could not be synced.";
    return json({ ok: false, error: message }, 502);
  }
}
