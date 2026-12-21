import { authorizeEmailDeskRequest } from "@/lib/email";
import {
  getEmailSendLogStore,
  parseEmailSendLogQuery,
  sendLogStoreTracking,
} from "@/lib/email-send-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function GET(request: Request) {
  if (!authorizeEmailDeskRequest(request)) {
    return json(
      {
        ok: false,
        error: "This endpoint requires Authorization: Bearer <EMAIL_API_SECRET> or an x-api-key header.",
      },
      401,
    );
  }

  const url = new URL(request.url);
  const query = parseEmailSendLogQuery(url.searchParams);
  const store = getEmailSendLogStore();

  try {
    const page = await store.search(query);
    return json({
      ok: true,
      tracking: sendLogStoreTracking(),
      ...page,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The send log could not be read.";
    return json({ ok: false, error: message }, 502);
  }
}
