import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { placeLabel, searchPlaces } from "@/lib/placeSearch";
import { BranchInfoSection } from "@/components/branch/BranchInfoSection";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { organizationId: "org1" } }) }));
vi.mock("@/lib/supabase/data", () => ({ getSessionYears: () => Promise.resolve({ data: [] }) }));

/**
 * Typing a town or district finds it with its district and state, so the
 * address fields fill from one box; the branch code shows itself.
 */
describe("place search", () => {
  it("finds a district with its state", () => {
    const hit = searchPlaces("bhojp").find((p) => p.kind === "district");
    expect(hit).toMatchObject({ name: "Bhojpur", state: "Bihar", district: "Bhojpur" });
    expect(placeLabel(hit!)).toBe("Bhojpur district — Bihar");
  });

  it("finds a town and its district", () => {
    const hit = searchPlaces("noida").find((p) => p.kind === "city" && p.name === "Noida");
    expect(hit).toMatchObject({ district: "Gautam Buddha Nagar", state: "Uttar Pradesh", city: "Noida" });
  });

  it("puts names that start with the words first, and waits for two letters", () => {
    expect(searchPlaces("a")).toEqual([]);
    const names = searchPlaces("pat").map((p) => p.name.toLowerCase());
    const firstContains = names.findIndex((n) => !n.startsWith("pat"));
    if (firstContains >= 0) expect(names.slice(firstContains).every((n) => !n.startsWith("pat"))).toBe(true);
  });
});

describe("branch code field", () => {
  it("shows the code made for the branch and keeps one typed over it", () => {
    const { rerender } = render(<BranchInfoSection code="COCA/BR/AR/004" />);
    const field = screen.getByLabelText("Branch Code") as HTMLInputElement;
    expect(field.value).toBe("COCA/BR/AR/004");
    rerender(<BranchInfoSection code="COCA/BR/PA/004" />);
    expect(field.value).toBe("COCA/BR/PA/004");
    fireEvent.change(field, { target: { value: "my-01" } });
    rerender(<BranchInfoSection code="COCA/BR/AR/004" />);
    expect(field.value).toBe("MY-01");
    fireEvent.change(field, { target: { value: "" } });
    expect(field.value).toBe("COCA/BR/AR/004");
  });

  it("is read-only for a centre", () => {
    render(<BranchInfoSection code="COCA/BR/AR/…" locked />);
    expect((screen.getByLabelText("Branch Code") as HTMLInputElement).readOnly).toBe(true);
  });
});
