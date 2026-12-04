import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import {
  arrivalCounts,
  buildLeadLink,
  campaignBreakdown,
  campaignSlug,
  hasLeadAccess,
  leadChannel,
  readTracking,
  withLeadAccess,
} from "@/lib/leads";
import { canAccessWithRole, menuFor, modulesForView } from "@/lib/navigation";
import { classicMenu } from "@/lib/classicMenu";

const rpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));

import LeadForm from "@/pages/public/LeadForm";

describe("ad tracking", () => {
  it("keeps the utm tags and click ids from the form's address", () => {
    expect(
      readTracking("?utm_source=facebook&utm_campaign=dca_jan&fbclid=abc&other=x", "/lead/student"),
    ).toEqual({ utm_source: "facebook", utm_campaign: "dca_jan", fbclid: "abc", page: "/lead/student" });
  });

  it("names the channel the way the office does, whatever the ad tagged", () => {
    expect(leadChannel({ utm_source: "FB" })).toBe("Facebook Ads");
    expect(leadChannel({ utm_source: "ig" })).toBe("Instagram Ads");
    expect(leadChannel({ fbclid: "x" })).toBe("Facebook Ads");
    expect(leadChannel({ gclid: "x" })).toBe("Google Ads");
    expect(leadChannel({ utm_source: "newspaper" })).toBe("Newspaper");
    expect(leadChannel({})).toBe("Lead Form");
  });

  it("builds an ad link with the channel, campaign and centre", () => {
    const link = new URL(
      buildLeadLink("https://x.in/computercentre/lead/student", {
        source: "facebook",
        medium: "paid_social",
        campaign: "DCA January!",
        centre: "b1",
      }),
    );
    expect(link.pathname).toBe("/computercentre/lead/student");
    expect(Object.fromEntries(link.searchParams)).toEqual({
      centre: "b1",
      utm_source: "facebook",
      utm_medium: "paid_social",
      utm_campaign: "dca_january",
    });
    expect(campaignSlug("  ")).toBe("");
  });
});

describe("lead counts", () => {
  const NOW = new Date("2026-12-03T15:00:00");
  it("counts today, the last seven days and this month", () => {
    const leads = [
      { createdAt: "2026-12-03T09:00:00" },
      { createdAt: "2026-11-28T09:00:00" },
      { createdAt: "2026-11-20T09:00:00" },
      { createdAt: "2026-12-01T09:00:00" },
      { createdAt: "" },
    ];
    expect(arrivalCounts(leads, NOW)).toEqual({ today: 1, week: 3, month: 2 });
  });

  it("counts leads per campaign, with conversions, ignoring leads with none", () => {
    const rows = campaignBreakdown(
      [
        { utmCampaign: "dca_jan", source: "Facebook Ads", status: "Admission" },
        { utmCampaign: "dca_jan", source: "Facebook Ads", status: "New" },
        { utmCampaign: "tally", source: "Instagram Ads", status: "New" },
        { utmCampaign: "", source: "Walk-in", status: "New" },
      ],
      "Admission",
    );
    expect(rows).toEqual([
      { campaign: "dca_jan", source: "Facebook Ads", count: 2, converted: 1 },
      { campaign: "tally", source: "Instagram Ads", count: 1, converted: 0 },
    ]);
  });
});

describe("lead access on a role", () => {
  const adminPages = modulesForView("admin").flatMap((g) => g.items.map((i) => i.url));

  it("an empty module list (the full menu) has lead access", () => {
    expect(hasLeadAccess([], "admin")).toBe(true);
    expect(hasLeadAccess(["/user/all"], "admin")).toBe(false);
  });

  it("switching it off a full-menu role keeps everything else", () => {
    const off = withLeadAccess([], "admin", false, adminPages);
    expect(off).not.toContain("/enquiry/admission-leads");
    expect(off).not.toContain("/branch/leads");
    expect(off).toContain("/user/all");
    expect(off.length).toBe(adminPages.length - 2);
  });

  it("switching it on adds the lead pages to a narrowed role", () => {
    expect(withLeadAccess(["/user/all"], "admin", true, adminPages).sort()).toEqual(
      ["/branch/leads", "/enquiry/admission-leads", "/user/all"].sort(),
    );
    expect(withLeadAccess([], "admin", true, adminPages)).toEqual([]);
  });

  it("switching it off a telecaller does not hand them the whole menu", () => {
    const off = withLeadAccess(["/enquiry/admission-leads", "/branch/leads"], "admin", false, adminPages);
    expect(off).toEqual(["/"]);
    expect(canAccessWithRole("admin", "/enquiry/admission-leads", off)).toBe(false);
    expect(canAccessWithRole("admin", "/user/all", off)).toBe(false);
    expect(canAccessWithRole("admin", "/", off)).toBe(true);
    expect(menuFor("admin", off)).toEqual([]);
  });

  it("a telecaller with only the lead pages opens them and nothing else", () => {
    const telecaller = ["/enquiry/admission-leads", "/branch/leads"];
    expect(canAccessWithRole("admin", "/enquiry/admission-leads", telecaller)).toBe(true);
    expect(canAccessWithRole("admin", "/branch/leads", telecaller)).toBe(true);
    expect(canAccessWithRole("admin", "/user/all", telecaller)).toBe(false);
    expect(menuFor("admin", telecaller).map((g) => g.title)).toEqual(["Leads"]);
    const classic = classicMenu("admin", telecaller);
    expect(classic.map((e) => e.title)).toEqual(["Dashboard", "Leads"]);
    expect(classic[1].items?.map((i) => i.title)).toEqual(["Student Leads", "Franchise Leads"]);
  });

  it("a centre has Student Leads in its own menu", () => {
    const titles = classicMenu("franchise").map((e) => e.title);
    expect(titles).toContain("Student Leads");
  });
});

describe("public lead form", () => {
  beforeEach(() => rpc.mockReset());

  const open = (path: string, kind: "student" | "franchise") =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/lead/:kind" element={<LeadForm kind={kind} />} />
        </Routes>
      </MemoryRouter>,
    );

  it("sends a student lead with the ad's tags", async () => {
    rpc.mockResolvedValue({ data: { id: "l1", centre: null, duplicate: false }, error: null });
    open("/lead/student?utm_source=facebook&utm_campaign=dca_jan&fbclid=zz", "student");
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: "Priya Kumari" } });
    fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: "9876543210" } });
    fireEvent.click(screen.getByRole("button", { name: /Call me back/ }));
    await waitFor(() => expect(screen.getByText(/Thank you, Priya/)).toBeInTheDocument());
    expect(rpc).toHaveBeenCalledWith(
      "submit_student_lead",
      expect.objectContaining({
        p_name: "Priya Kumari",
        p_phone: "9876543210",
        p_branch_id: null,
        p_tracking: { utm_source: "facebook", utm_campaign: "dca_jan", fbclid: "zz", page: "/lead/student" },
      }),
    );
  });

  it("refuses a bad mobile number before sending", async () => {
    open("/lead/franchise", "franchise");
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: "Amit" } });
    fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: "12345" } });
    fireEvent.click(screen.getByRole("button", { name: /Request a call/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/10-digit/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends a franchise lead", async () => {
    rpc.mockResolvedValue({ data: { id: "f1", leadNo: "FRL-1", duplicate: false }, error: null });
    open("/lead/franchise?utm_source=instagram&utm_campaign=franchise_bihar", "franchise");
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: "Amit Singh" } });
    fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: "8252532179" } });
    fireEvent.click(screen.getByRole("button", { name: /Request a call/ }));
    await waitFor(() => expect(screen.getByText(/Thank you, Amit/)).toBeInTheDocument());
    expect(rpc).toHaveBeenCalledWith(
      "submit_franchise_lead",
      expect.objectContaining({
        p_name: "Amit Singh",
        p_state: "Bihar",
        p_tracking: expect.objectContaining({ utm_source: "instagram", utm_campaign: "franchise_bihar" }),
      }),
    );
  });
});

import { LeadCapturePanel } from "@/components/leads/LeadCapturePanel";

describe("lead form panel on the lead pages", () => {
  it("shows the centre's own form link and counts leads by campaign", () => {
    const today = new Date().toISOString();
    render(
      <LeadCapturePanel
        kind="student"
        centreId="b1"
        convertedStage="Admission"
        leads={[
          { createdAt: today, status: "New", source: "Facebook Ads", utmCampaign: "dca_jan", captureForm: "lead-form" },
          { createdAt: today, status: "Admission", source: "Facebook Ads", utmCampaign: "dca_jan", captureForm: "lead-form" },
          { createdAt: today, status: "New", source: "Website", captureForm: "website" },
        ]}
      />,
    );
    const link = (screen.getByLabelText("Form link") as HTMLInputElement).value;
    expect(link).toMatch(/\/lead\/student\?centre=b1$/);
    expect((screen.getByLabelText("Ad link") as HTMLInputElement).value).toContain("utm_source=facebook");
    expect(screen.getByText("dca_jan")).toBeInTheDocument();
    expect(screen.getByText(/From website:/).textContent).toContain("1");
  });
});
