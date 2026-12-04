import { supabase } from "./client";
import type { LeadTracking } from "@/lib/leads";

/**
 * The public lead forms (supabase/schema/lead-capture.sql). A visitor with no
 * login fills a short form from an ad; the lead lands in Admission Leads or
 * Branch Leads with the campaign it came from.
 */

const SETUP_HINT = "The lead form is not set up yet. Run supabase/schema/lead-capture.sql in Supabase.";
const missing = (error: { code?: string; message?: string } | null) =>
  error?.code === "PGRST202" || error?.code === "42883" || /does not exist|schema cache|Could not find the function/i.test(error?.message || "");
const readable = (error: { code?: string; message?: string }) =>
  missing(error) ? SETUP_HINT : (error.message || "Request failed").replace(/^.*INVALID:\s*/, "");

export interface StudentLeadInput {
  name: string;
  phone: string;
  course?: string;
  city?: string;
  qualification?: string;
  message?: string;
  centreId?: string | null;
}

export async function submitStudentLead(input: StudentLeadInput, tracking: LeadTracking) {
  const { data, error } = await supabase.rpc("submit_student_lead", {
    p_name: input.name,
    p_phone: input.phone,
    p_course: input.course || null,
    p_city: input.city || null,
    p_qualification: input.qualification || null,
    p_branch_id: input.centreId || null,
    p_message: input.message || null,
    p_tracking: tracking,
  });
  if (error) throw new Error(readable(error));
  return data as { id: string; centre: string | null; duplicate: boolean };
}

export interface FranchiseLeadInput {
  name: string;
  phone: string;
  email?: string;
  state?: string;
  district?: string;
  city?: string;
  investment?: string;
  message?: string;
}

export async function submitFranchiseLead(input: FranchiseLeadInput, tracking: LeadTracking) {
  const { data, error } = await supabase.rpc("submit_franchise_lead", {
    p_name: input.name,
    p_phone: input.phone,
    p_email: input.email || null,
    p_state: input.state || null,
    p_district: input.district || null,
    p_city: input.city || null,
    p_investment: input.investment || null,
    p_message: input.message || null,
    p_tracking: tracking,
  });
  if (error) throw new Error(readable(error));
  return data as { id: string; leadNo: string; duplicate: boolean };
}
