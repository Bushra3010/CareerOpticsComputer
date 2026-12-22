import { certificatePdf } from "@/lib/documents";
import { supabase } from "@/lib/supabase/client";
import { getStudentDocument } from "@/lib/supabase/data";
import {
  approvalFor,
  getAdmitCards,
  getIssuedCertificates,
  getMarksheets,
  getPrintApprovals,
} from "@/lib/supabase/examWorkflow";
import type { CourseTermSource } from "@/lib/examWorkflow";
import { printMarksheet } from "./printMarksheet";

type Builder = () => Promise<void>;

/**
 * One student's result documents, ready to be made: the marksheet (the final
 * passed term, else the latest) and the certificate once it is issued. Each
 * is drawn by the same code the Results and Certificates pages print with,
 * and a centre's marksheet only once the head office has approved it.
 *
 * `missing` says, in words for a toast, what could not be included and why.
 */
export async function studentResultDocs(
  studentId: string,
  opts: { ownBranch: string | null; organizationId: string | null; isAdmin: boolean },
): Promise<{ builders: Builder[]; kinds: string[]; missing: string[] }> {
  const [sheets, cards, approvals, issued] = await Promise.all([
    getMarksheets({ studentId }),
    getAdmitCards({ studentId }).catch(() => []),
    getPrintApprovals(opts.ownBranch).catch(() => null),
    getIssuedCertificates(opts.ownBranch),
  ]);
  const builders: Builder[] = [];
  const kinds: string[] = [];
  const missing: string[] = [];
  const rollOf = (term?: number) =>
    (term ? cards.find((c) => c.term === term) : undefined)?.rollNo || [...cards].sort((a, b) => b.term - a.term)[0]?.rollNo;

  const sheet =
    sheets.find((s) => s.isFinal && s.result === "PASS") || [...sheets].sort((a, b) => b.term - a.term)[0];
  if (!sheet) {
    missing.push("No result has been made for this student yet.");
  } else if (!opts.isAdmin && approvalFor(approvals, "MARKSHEET", sheet.id) !== "APPROVED") {
    missing.push("The marksheet is waiting for the head office's approval.");
  } else {
    const { data: course } = await supabase.from("courses").select("*").eq("id", sheet.courseId).maybeSingle();
    builders.push(() =>
      printMarksheet(sheet, {
        course: (course as CourseTermSource | null) ?? null,
        rollNo: rollOf(sheet.term),
        examinationDate: sheet.issueDate,
        organizationId: opts.organizationId,
        ownBranch: opts.ownBranch,
      }),
    );
    kinds.push("result");
  }

  const cert = issued.find((c) => c.studentId === studentId);
  if (cert) {
    builders.push(async () => {
      const { data } = await getStudentDocument(studentId, opts.ownBranch);
      const doc = { ...data, rollNo: rollOf() || data.rollNo, issueDate: cert.issueDate, examinationDate: cert.examConductedDate };
      const extra = { certificate_no: cert.certificateNo || "", ...(cert.certificateNo ? { certificate_id: cert.certificateNo } : {}) };
      await certificatePdf(doc, extra);
    });
    kinds.push("certificate");
  } else if (sheet) {
    missing.push("The certificate has not been issued yet.");
  }

  return { builders, kinds, missing };
}

/** The number to send a student's documents to: their WhatsApp, else mobile, else a parent's. */
export async function studentPhone(studentId: string): Promise<string> {
  const { data } = await supabase.from("students").select("*").eq("id", studentId).maybeSingle();
  const row = (data || {}) as Record<string, unknown>;
  return String(row.whatsappNumber || row.phone || row.fatherPhone || "");
}
