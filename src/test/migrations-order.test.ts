import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "../../drizzle/migrations");

describe("Fresh-database SQL migrations order", () => {
  it("defines public.record_payment before any GRANT/REVOKE touches it in 0000", () => {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, "0000_migration.sql"), "utf8");
    const createIdx = sql.indexOf("create or replace function public.record_payment");
    const firstGrantOrRevoke = Math.min(
      ...[
        sql.indexOf("grant execute on function public.record_payment"),
        sql.indexOf("revoke execute on function public.record_payment"),
      ].filter((i) => i !== -1),
    );
    expect(createIdx).toBeGreaterThan(-1);
    expect(firstGrantOrRevoke).toBeGreaterThan(createIdx);
  });

  it("ensures both private storage buckets and policies are applied idempotently in 0008", () => {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, "0008_harden_storage_uploads.sql"), "utf8");
    expect(sql).toMatch(/insert into storage\.buckets/i);
    expect(sql).toContain("'saree-images'");
    expect(sql).toContain("'review-images'");
    expect(sql).toMatch(/on conflict\s*\(id\)\s*do update/i);
    expect(sql).toContain('drop policy if exists "Public read catalog saree images"');
    expect(sql).toContain('drop policy if exists "Authors read own review images"');
  });

  it("locks down public.rate_limits and consume_rate_limit strictly to service_role in 0009", () => {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, "0009_distributed_rate_limit.sql"), "utf8");
    expect(sql).toMatch(/enable row level security/i);
    expect(sql).toMatch(
      /revoke all on table public\.rate_limits from public, anon, authenticated/i,
    );
    expect(sql).toMatch(
      /revoke execute on function public\.consume_rate_limit\(text, integer, integer\) from public, anon, authenticated/i,
    );
  });

  it("creates private exchange-proofs bucket and enforces 48-hour video proof exchange in 0010", () => {
    const sql = readFileSync(
      path.join(MIGRATIONS_DIR, "0010_exchange_policy_and_video_proofs.sql"),
      "utf8",
    );
    expect(sql).toContain("'exchange-proofs'");
    expect(sql).toContain("video_proof_path");
    expect(sql).toContain("48.0");
    expect(sql).toContain("VIDEO_PROOF_REQUIRED");
  });
});
