/**
 * Reading the admission pipeline.
 *
 * A lead's worth is in when it was last touched and when it is due to be
 * touched again, so the derivations here are mostly about dates: which calls
 * are overdue, which are today, and how the month is going against the last.
 */
import type { AdmissionLead, LeadStage } from "@/lib/supabase/data";
import { LEAD_STAGES } from "@/lib/supabase/data";

export type FollowUpBucket = "Overdue" | "Today" | "Upcoming" | "None";

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * When the next call on this lead falls.
 *
 * Compared as days rather than instants: a call booked for 4pm today is due
 * today, not overdue because the morning has passed.
 */
export function followUpBucket(followUpAt: string, now = new Date()): FollowUpBucket {
  if (!followUpAt) return "None";
  const due = new Date(followUpAt);
  if (Number.isNaN(due.getTime())) return "None";
  const today = startOfDay(now);
  const day = startOfDay(due);
  if (day < today) return "Overdue";
  if (day === today) return "Today";
  return "Upcoming";
}

/**
 * The board: one column per stage, in the order given.
 *
 * Structural rather than tied to one lead type — the franchise register runs
 * the same board over a different set of stages, and the date and grouping
 * rules below are worth having in one tested place rather than two.
 */
export function pipeline<S extends string, T extends { status: string }>(
  leads: T[],
  stages: readonly S[],
): Array<{ stage: S; leads: T[] }> {
  return stages.map((stage) => ({
    stage,
    leads: leads.filter((lead) => lead.status === stage),
  }));
}

/** The admission board, over the stages an admission lead moves through. */
export const admissionPipeline = (leads: AdmissionLead[]) =>
  pipeline<LeadStage, AdmissionLead>(leads, LEAD_STAGES as readonly LeadStage[]);

/**
 * Where enquiries come from, biggest first.
 *
 * A percentage of nothing is not zero percent, it is nothing to show — an
 * empty list says so rather than drawing five bars all at 0%.
 */
export function sourceBreakdown<T extends { source?: string }>(
  leads: T[],
): Array<{ source: string; count: number; percent: number }> {
  const counted = new Map<string, number>();
  for (const lead of leads) {
    const source = lead.source?.trim() || "Not recorded";
    counted.set(source, (counted.get(source) ?? 0) + 1);
  }
  const total = leads.length;
  if (!total) return [];
  return [...counted.entries()]
    .map(([source, count]) => ({ source, count, percent: Math.round((count / total) * 100) }))
    .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source));
}

/** Leads created per month, oldest first, for the performance bars. */
export function monthlyEnquiries<T extends { createdAt?: string }>(
  leads: T[],
  months = 6,
  now = new Date(),
): Array<{ label: string; count: number }> {
  const buckets: Array<{ label: string; key: string; count: number }> = [];
  for (let back = months - 1; back >= 0; back -= 1) {
    const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
    buckets.push({
      label: month.toLocaleDateString("en-IN", { month: "short" }),
      key: `${month.getFullYear()}-${month.getMonth()}`,
      count: 0,
    });
  }
  const index = new Map(buckets.map((bucket, i) => [bucket.key, i]));
  for (const lead of leads) {
    if (!lead.createdAt) continue;
    const created = new Date(lead.createdAt);
    if (Number.isNaN(created.getTime())) continue;
    const at = index.get(`${created.getFullYear()}-${created.getMonth()}`);
    if (at !== undefined) buckets[at].count += 1;
  }
  return buckets.map(({ label, count }) => ({ label, count }));
}

/** The eight figures across the top. */
export function leadSummary(leads: AdmissionLead[], now = new Date()) {
  const thisMonth = leads.filter((lead) => {
    if (!lead.createdAt) return false;
    const created = new Date(lead.createdAt);
    return (
      !Number.isNaN(created.getTime()) &&
      created.getMonth() === now.getMonth() &&
      created.getFullYear() === now.getFullYear()
    );
  });
  const dueToday = leads.filter((lead) => {
    const bucket = followUpBucket(lead.followUpAt, now);
    // Overdue calls are due too — leaving them out is how they stay missed.
    return bucket === "Today" || bucket === "Overdue";
  });

  return {
    total: leads.length,
    newThisMonth: thisMonth.length,
    followUpsDue: dueToday.length,
    counselling: leads.filter((l) => l.status === "Counselling").length,
    demo: leads.filter((l) => l.status === "Demo Class").length,
    admissions: leads.filter((l) => l.status === "Admission").length,
    lost: leads.filter((l) => l.status === "Lost" || l.status === "Not Interested").length,
  };
}

/** Today's call list: overdue first, then today, each by the time it is due. */
export function followUpQueue<T extends { followUpAt?: string }>(leads: T[], now = new Date()): T[] {
  const rank: Record<FollowUpBucket, number> = { Overdue: 0, Today: 1, Upcoming: 2, None: 3 };
  return leads
    .filter((lead) => {
      const bucket = followUpBucket(lead.followUpAt ?? "", now);
      return bucket === "Overdue" || bucket === "Today";
    })
    .sort((a, b) => {
      const byBucket =
        rank[followUpBucket(a.followUpAt ?? "", now)] - rank[followUpBucket(b.followUpAt ?? "", now)];
      return byBucket || new Date(a.followUpAt ?? 0).getTime() - new Date(b.followUpAt ?? 0).getTime();
    });
}

/** Why a lead cannot be saved, or null when it can. */
export function leadProblem(draft: { studentName: string; phone: string }): string | null {
  if (!draft.studentName.trim()) return "The student's name is required.";
  const digits = draft.phone.replace(/\D/g, "");
  if (digits.length < 10) return "Enter a mobile number of at least 10 digits.";
  return null;
}

/* ---------------------------------------------------------------------------
 * Lead forms for ads (supabase/schema/lead-capture.sql).
 *
 * The public forms at /lead/student and /lead/franchise read the tags an ad
 * puts on its link, and the lead pages count leads by them.
 * ------------------------------------------------------------------------- */

/** The URL parameters a lead form keeps, as the ad platforms spell them. */
export const TRACKING_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "gclid",
] as const;

export type LeadTracking = Partial<Record<(typeof TRACKING_KEYS)[number] | "page", string>>;

/** The tags on a form's own address, plus the page it was opened on. */
export function readTracking(search: string, page = ""): LeadTracking {
  const params = new URLSearchParams(search);
  const out: LeadTracking = {};
  for (const key of TRACKING_KEYS) {
    const value = params.get(key)?.trim();
    if (value) out[key] = value.slice(0, 300);
  }
  if (page) out.page = page.slice(0, 300);
  return out;
}

/** The channels the link builder offers, with the tag each one puts on the link. */
export const AD_CHANNELS = [
  { label: "Facebook Ads", source: "facebook", medium: "paid_social" },
  { label: "Instagram Ads", source: "instagram", medium: "paid_social" },
  { label: "Google Ads", source: "google", medium: "cpc" },
  { label: "WhatsApp", source: "whatsapp", medium: "social" },
  { label: "YouTube", source: "youtube", medium: "video" },
  { label: "SMS", source: "sms", medium: "sms" },
] as const;

/**
 * The channel a lead came through, as the database names it (lead_channel()
 * in lead-capture.sql — kept in step with it so the page and the database
 * never disagree about where a lead came from).
 */
export function leadChannel(tracking: LeadTracking): string {
  const source = (tracking.utm_source ?? "").trim().toLowerCase();
  if (["fb", "facebook", "meta", "facebook.com", "m.facebook.com"].includes(source)) return "Facebook Ads";
  if (["ig", "instagram", "instagram.com"].includes(source)) return "Instagram Ads";
  if (["google", "gads", "adwords", "youtube"].includes(source)) return "Google Ads";
  if (["wa", "whatsapp"].includes(source)) return "WhatsApp";
  if (source) return source.replace(/\b\w/g, (c) => c.toUpperCase());
  if (tracking.fbclid) return "Facebook Ads";
  if (tracking.gclid) return "Google Ads";
  return "Lead Form";
}

/** A campaign name as a link tag: lower case, words joined by underscores. */
export const campaignSlug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

/**
 * The link to put in an ad: the form's address with the channel and campaign
 * tagged on, and the centre when a centre shares its own form.
 */
export function buildLeadLink(
  base: string,
  options: { source?: string; medium?: string; campaign?: string; centre?: string | null } = {},
): string {
  const url = new URL(base);
  if (options.centre) url.searchParams.set("centre", options.centre);
  if (options.source) url.searchParams.set("utm_source", options.source);
  if (options.medium) url.searchParams.set("utm_medium", options.medium);
  const campaign = campaignSlug(options.campaign ?? "");
  if (campaign) url.searchParams.set("utm_campaign", campaign);
  return url.toString();
}

/** How many leads arrived today, in the last seven days and this month. */
export function arrivalCounts<T extends { createdAt?: string }>(leads: T[], now = new Date()) {
  const today = startOfDay(now);
  const weekAgo = today - 6 * 24 * 60 * 60 * 1000;
  let todayCount = 0;
  let week = 0;
  let month = 0;
  for (const lead of leads) {
    if (!lead.createdAt) continue;
    const created = new Date(lead.createdAt);
    if (Number.isNaN(created.getTime())) continue;
    const day = startOfDay(created);
    if (day === today) todayCount += 1;
    if (day >= weekAgo && day <= today) week += 1;
    if (created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth()) month += 1;
  }
  return { today: todayCount, week, month };
}

/**
 * Leads per ad campaign, most first, with how many of them converted.
 * Leads that came with no campaign are left out: this is the ads' table,
 * and walk-ins already have the source breakdown.
 */
export function campaignBreakdown<T extends { utmCampaign?: string; source?: string; status: string }>(
  leads: T[],
  convertedStage: string,
): Array<{ campaign: string; source: string; count: number; converted: number }> {
  const rows = new Map<string, { campaign: string; source: string; count: number; converted: number }>();
  for (const lead of leads) {
    const campaign = lead.utmCampaign?.trim();
    if (!campaign) continue;
    const source = lead.source?.trim() || "Not recorded";
    const key = `${campaign}\u0000${source}`;
    const row = rows.get(key) ?? { campaign, source, count: 0, converted: 0 };
    row.count += 1;
    if (lead.status === convertedStage) row.converted += 1;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.campaign.localeCompare(b.campaign));
}

/**
 * The pages that are "lead access" for a view. A role's lead access is these
 * pages being in its module list.
 */
export const LEAD_PAGES: Record<"admin" | "franchise" | "student", string[]> = {
  admin: ["/enquiry/admission-leads", "/branch/leads"],
  franchise: ["/enquiry/admission-leads"],
  student: [],
};

/** Whether a role's module list opens its view's lead pages. Empty means everything. */
export function hasLeadAccess(modules: string[], view: keyof typeof LEAD_PAGES): boolean {
  const pages = LEAD_PAGES[view];
  if (!pages.length) return false;
  if (!modules.length) return true;
  return pages.some((page) => modules.includes(page));
}

/**
 * A role's module list with lead access switched on or off.
 *
 * An empty list means the whole menu of the view, so switching leads off one
 * has to spell that menu out first (`viewPages`) and drop the lead pages from
 * it; switching them on for an empty list changes nothing.
 */
export function withLeadAccess(
  modules: string[],
  view: keyof typeof LEAD_PAGES,
  on: boolean,
  viewPages: string[],
): string[] {
  const pages = LEAD_PAGES[view];
  if (on) {
    if (!modules.length) return modules;
    return [...new Set([...modules, ...pages])];
  }
  const base = modules.length ? modules : viewPages;
  const left = base.filter((page) => !pages.includes(page));
  // An empty list would mean the whole menu again, so a role left with no
  // pages (a Telecaller with its leads taken away) keeps only the home page.
  return left.length ? left : ["/"];
}
