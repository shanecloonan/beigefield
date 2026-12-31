/**
 * Bug Bounty phases. Read-only.
 * Fixture phases lint local source. An address lookup asks Sourcify once.
 * Neither path writes scan rows or changes heat.
 */

import { NextResponse } from "next/server";
import { PHASES, lookupSourcify, runFixtureSuite } from "@/lib/bugbounty/phases";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function GET() {
  return json({
    ok: true,
    phases: PHASES,
    fixtures: runFixtureSuite(),
  });
}

export async function POST(request: Request) {
  let body: { address?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Expected JSON." }, 400);
  }
  const lookup = await lookupSourcify(body.address);
  if (!lookup.ok && !lookup.address) return json(lookup, 400);
  return json(lookup, lookup.ok ? 200 : 503);
}
