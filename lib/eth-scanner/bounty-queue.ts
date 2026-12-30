/**
 * Bug-bounty priority queue stored on the existing eth_scan_backfill cursor.
 * No new table. The scan cycle reads this before lists, fresh deploys, and random.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeAddress } from "@/lib/eth-scanner/lists";

export const BOUNTY_QUEUE_ID = "bug-bounty-queue";

export type BountyQueue = {
  pending: string[];
  done: string[];
  uploadedAt: string | null;
  filename: string | null;
};

function asAddresses(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const address = normalizeAddress(item);
    if (!address || seen.has(address)) continue;
    seen.add(address);
    out.push(address);
  }
  return out;
}

export function bountyQueueFromRow(row: { stats?: unknown } | null | undefined): BountyQueue {
  const stats = row?.stats && typeof row.stats === "object" ? (row.stats as Record<string, unknown>) : {};
  return {
    pending: asAddresses(stats.pending),
    done: asAddresses(stats.done),
    uploadedAt: typeof stats.uploaded_at === "string" ? stats.uploaded_at : null,
    filename: typeof stats.filename === "string" ? stats.filename : null,
  };
}

export async function readBountyQueue(sb: SupabaseClient): Promise<BountyQueue> {
  const { data, error } = await sb
    .from("eth_scan_backfill")
    .select("stats")
    .eq("id", BOUNTY_QUEUE_ID)
    .limit(1);
  if (error) throw new Error(error.message || "Could not read the bug bounty queue.");
  return bountyQueueFromRow(Array.isArray(data) ? data[0] : null);
}

export async function replaceBountyQueue(
  sb: SupabaseClient,
  addresses: string[],
  filename: string,
): Promise<BountyQueue> {
  const pending = asAddresses(addresses);
  const uploadedAt = new Date().toISOString();
  const queue: BountyQueue = { pending, done: [], uploadedAt, filename };
  const { error } = await sb.from("eth_scan_backfill").upsert(
    {
      id: BOUNTY_QUEUE_ID,
      start_block: 0,
      end_block: pending.length,
      cursor_block: 0,
      status: pending.length ? "running" : "done",
      source: "bug-bounty",
      stats: {
        pending,
        done: [],
        uploaded_at: uploadedAt,
        filename,
      },
      updated_at: uploadedAt,
    },
    { onConflict: "id" },
  );
  if (error) throw new Error(error.message || "Could not save the bug bounty queue.");
  return queue;
}
