import { afterEach, describe, expect, it, vi } from "vitest";
import { capturePdf, capturePdfs, savePdf, sharePdf, whatsappNumber, whatsappTextLink, whatsappWebLink } from "@/lib/pdfShare";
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

  it("sends the marksheet and certificate together as files, not links", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const files = await capturePdfs([() => savePdf(fakeDoc() as any, "marksheet-1"), () => savePdf(fakeDoc() as any, "certificate-1")]);
    expect(files.map((f) => f.name)).toEqual(["marksheet-1.pdf", "certificate-1.pdf"]);
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { canShare: () => true, share });
    expect(await sharePdf(files, "Dear Rahul,\nThis is your result and certificate.")).toBe("shared");
    const sent = share.mock.calls[0][0];
    expect(sent.files).toHaveLength(2);
    expect(sent.text).not.toMatch(/https?:/);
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

  it("addresses the student's own chat", () => {
    expect(whatsappNumber("7367878422")).toBe("917367878422");
    expect(whatsappNumber("+91 73678 78422")).toBe("917367878422");
    expect(whatsappNumber("07367878422")).toBe("917367878422");
    expect(whatsappNumber("")).toBe("");
    expect(whatsappWebLink("hi", "7367878422")).toBe("https://web.whatsapp.com/send?phone=917367878422&text=hi");
  });
});
