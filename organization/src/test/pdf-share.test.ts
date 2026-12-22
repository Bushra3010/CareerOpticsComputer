import { afterEach, describe, expect, it, vi } from "vitest";
import { capturePdf, savePdf, sharePdf, whatsappTextLink } from "@/lib/pdfShare";
import { shareCaption } from "@/hooks/use-whatsapp-pdf";

const fakeDoc = () => ({ save: vi.fn(), output: vi.fn(() => new Blob(["%PDF-1.4"], { type: "application/pdf" })) });

afterEach(() => {
  vi.restoreAllMocks();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (navigator as any).canShare;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (navigator as any).share;
});

describe("PDF sharing", () => {
  it("downloads as before when nothing is capturing", () => {
    const doc = fakeDoc();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    savePdf(doc as any, "marksheet-CO 001.pdf");
    expect(doc.save).toHaveBeenCalledWith("marksheet-CO-001.pdf");
  });

  it("hands back the whole PDF as a file instead of downloading it", async () => {
    const doc = fakeDoc();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const file = await capturePdf(async () => savePdf(doc as any, "certificate-7"));
    expect(doc.save).not.toHaveBeenCalled();
    expect(file.name).toBe("certificate-7.pdf");
    expect(file.type).toBe("application/pdf");
    expect(file.size).toBeGreaterThan(0);
  });

  it("shares the file with the message under it", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { canShare: () => true, share });
    const file = new File(["x"], "result.pdf", { type: "application/pdf" });
    expect(await sharePdf(file, "This is the result of Asha.")).toBe("shared");
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ files: [file], text: "This is the result of Asha." }));
  });

  it("asks for a second tap when the browser refuses a late share", async () => {
    const err = Object.assign(new Error("no gesture"), { name: "NotAllowedError" });
    Object.assign(navigator, { canShare: () => true, share: vi.fn().mockRejectedValue(err) });
    expect(await sharePdf(new File(["x"], "a.pdf"), "t")).toBe("needs-tap");
  });

  it("writes what the document is under it", () => {
    expect(shareCaption("result", "Asha Kumari", "DCA, Semester 1", "Career Optics")).toBe("This is the result of Asha Kumari (DCA, Semester 1).\n- Career Optics");
  });

  it("opens the student's chat when the number is known", () => {
    expect(whatsappTextLink("hi", "98765 43210")).toBe("https://wa.me/919876543210?text=hi");
    expect(whatsappTextLink("hi")).toBe("https://wa.me/?text=hi");
  });
});
