/**
 * Bug-bounty priority queue for the Bug Bounty auto-run. Upload replaces the queue.
 * The scan cycle reads it before lists, fresh deploys, and random contracts.
 */

import { NextResponse } from "next/server";
import { parseBountySpreadsheet } from "@/lib/bugbounty/bounty-spreadsheet";
import { readBountyQueue, replaceBountyQueue } from "@/lib/bugbounty/bounty-queue";
import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";
import { normalizeAddress } from "@/lib/eth-scanner/lists";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function GET() {
  const sb = createServiceSupabaseClient();
  if (!sb) return json({ ok: false, error: "Scan store is not connected." }, 503);
  try {
    const queue = await readBountyQueue(sb);
    return json({
      ok: true,
      pending: queue.pending.length,
      done: queue.done.length,
      uploaded_at: queue.uploadedAt,
      filename: queue.filename,
    });
  } catch {
    return json({ ok: false, error: "The bug bounty queue could not be loaded." }, 503);
  }
}

export async function POST(request: Request) {
  const sb = createServiceSupabaseClient();
  if (!sb) return json({ ok: false, error: "Scan store is not connected." }, 503);

  let addresses: string[] = [];
  let filename = "upload";
  let skipped = 0;
  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return json({ ok: false, error: "Attach a spreadsheet." }, 400);
      filename = file.name || "upload";
      const parsed = parseBountySpreadsheet(await file.arrayBuffer(), filename);
      if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
      addresses = parsed.addresses;
      skipped = parsed.skipped;
    } else {
      const body = (await request.json()) as { addresses?: unknown; filename?: unknown };
      filename = typeof body.filename === "string" && body.filename.trim() ? body.filename.trim() : "upload";
      const raw = Array.isArray(body.addresses) ? body.addresses : [];
      const seen = new Set<string>();
      for (const item of raw) {
        const address = normalizeAddress(item);
        if (!address || seen.has(address)) {
          skipped += 1;
          continue;
        }
        seen.add(address);
        addresses.push(address);
      }
      if (!addresses.length) return json({ ok: false, error: "No valid contract addresses were found." }, 400);
    }
    const queue = await replaceBountyQueue(sb, addresses, filename);
    return json({
      ok: true,
      pending: queue.pending.length,
      done: 0,
      skipped,
      uploaded_at: queue.uploadedAt,
      filename: queue.filename,
    });
  } catch {
    return json({ ok: false, error: "The bug bounty spreadsheet could not be saved." }, 503);
  }
}
