import fs from "node:fs";
import path from "node:path";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi } from "vitest";

/**
 * "Only own records": head office staff (the Branch Admin role) see the
 * franchises they created and the students they admitted, not everyone's.
 */

const m = vi.hoisted(() => ({ updateRole: vi.fn(), toast: vi.fn() }));

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: m.toast }) }));
vi.mock("@/components/layout/AppLayout", () => ({ AppLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "a1", role: "SUPER_ADMIN", organizationId: "org1" }, organizationId: "org1", view: "admin" }),
}));
vi.mock("@/lib/supabase/data", async (importOriginal) => {
  const real = await importOriginal<Record<string, unknown>>();
  return {
    ...real,
    getRoles: () =>
      Promise.resolve({
        success: true,
        data: [
          { id: "r-ba", organizationId: "org1", name: "Branch Admin", description: "", baseRole: "ORGANIZATION_ADMIN", modules: ["/branch/create"], isSystem: false, permissions: {}, ownRecordsOnly: false },
          { id: "org1:BRANCH_ADMIN", organizationId: "org1", name: "Franchise Owner", description: "", baseRole: "BRANCH_ADMIN", modules: [], isSystem: true, permissions: {}, ownRecordsOnly: false },
        ],
      }),
    getRoleUserCounts: () => Promise.resolve({ success: true, data: {} }),
    updateRole: (...a: unknown[]) => m.updateRole(...a),
  };
});

const { default: UserRoles } = await import("@/pages/user/UserRoles");

describe("Only own records", () => {
  it("is switched on for a role of the institute's own, not for the built-in ones", async () => {
    m.updateRole.mockResolvedValue({ success: true });
    render(<MemoryRouter><UserRoles /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("switch", { name: "Only own records for Branch Admin" }));
    await waitFor(() => expect(m.updateRole).toHaveBeenCalledWith("r-ba", { ownRecordsOnly: true }));
    expect(screen.queryByRole("switch", { name: "Only own records for Franchise Owner" })).toBeNull();
  });

  it("narrows only, by restrictive policies, and stamps who created each row", () => {
    const sql = fs.readFileSync(path.join(process.cwd(), "supabase/schema/own-records-scope.sql"), "utf8");
    expect(sql).toMatch(/create policy "Own records only" on public\.branches\s+as restrictive/);
    expect(sql).toMatch(/create policy "Own records only" on public\.students\s+as restrictive/);
    expect(sql).toMatch(/create trigger students_stamp_creator before insert on public\.students/);
    expect(sql).toMatch(/update public\.roles set "ownRecordsOnly" = true\s+where "name" = 'Branch Admin'/);
  });
});
