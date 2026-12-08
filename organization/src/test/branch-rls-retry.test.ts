import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * An admin signed in before their organisation claim was set holds a token
 * without it, and the branches policy refuses the insert. The save renews the
 * token and tries once more under the organisation the new token carries.
 */
const m = vi.hoisted(() => ({
  inserts: [] as Array<Record<string, unknown>>,
  results: [] as Array<{ data: unknown; error: { message: string; code?: string } | null }>,
  refresh: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => {
  const from = () => ({
    insert: (row: Record<string, unknown>) => {
      m.inserts.push(row);
      const result = m.results.shift() ?? { data: null, error: { message: "no result" } };
      return { select: () => ({ single: () => Promise.resolve(result) }) };
    },
  });
  return { supabase: { from, auth: { refreshSession: m.refresh } }, supabaseUrl: "https://x.supabase.co" };
});

const { createBranch } = await import("@/lib/supabase/data");

const RLS = { message: 'new row violates row-level security policy for table "branches"', code: "42501" };

beforeEach(() => {
  m.inserts.length = 0;
  m.results.length = 0;
  m.refresh.mockReset();
});

describe("adding a branch with a token from before the organisation claim", () => {
  it("renews the token and saves under the organisation it carries", async () => {
    m.results.push({ data: null, error: RLS }, { data: { id: "b9" }, error: null });
    m.refresh.mockResolvedValue({ data: { session: { user: { app_metadata: { organizationId: "org-claim" } } } } });
    const res = await createBranch("org-meta", { name: "Ara", code: "X1" });
    expect(res.data).toEqual({ id: "b9" });
    expect(m.refresh).toHaveBeenCalledTimes(1);
    expect(m.inserts.map((r) => r.organizationId)).toEqual(["org-meta", "org-claim"]);
  });

  it("explains what to do when the renewed token is refused too", async () => {
    m.results.push({ data: null, error: RLS }, { data: null, error: RLS });
    m.refresh.mockResolvedValue({ data: { session: { user: { app_metadata: { organizationId: "org-claim" } } } } });
    await expect(createBranch("org-meta", { name: "Ara", code: "X1" })).rejects.toThrow(/sign out and sign in again/);
  });
});
