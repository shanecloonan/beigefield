import { authorizeEmailRequest } from "@/lib/email";
import { getEmailRecipientStore } from "@/lib/email-recipients";
import {
  EMAIL_SPREADSHEET_MAX_BYTES,
  parseSpreadsheetColumnB,
} from "@/lib/email-spreadsheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

function missingStore() {
  return json(
    {
      ok: false,
      error:
        "The recipient list needs Supabase. Set SUPABASE_SERVICE_ROLE_KEY and apply the email_recipients migration.",
    },
    503,
  );
}

export async function GET() {
  const store = getEmailRecipientStore();
  if (!store) return missingStore();
  try {
    const stats = await store.stats();
    return json({ ok: true, ...stats });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Recipient stats could not be read.";
    return json({ ok: false, error: message }, 502);
  }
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

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: "The spreadsheet could not be read." }, 400);
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return json({ ok: false, error: "Attach a .xlsx, .xls, or .csv spreadsheet." }, 400);
  }
  if (file.size > EMAIL_SPREADSHEET_MAX_BYTES) {
    return json({ ok: false, error: "The spreadsheet is larger than 8 MB." }, 400);
  }

  const parsed = parseSpreadsheetColumnB(Buffer.from(await file.arrayBuffer()), file.name);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

  const store = getEmailRecipientStore();
  if (!store) return missingStore();

  try {
    const saved = await store.upsert(parsed.emails);
    return json({
      ok: true,
      filename: file.name,
      skipped: parsed.skipped,
      ...saved,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The recipient list could not be saved.";
    return json({ ok: false, error: message }, 502);
  }
}
