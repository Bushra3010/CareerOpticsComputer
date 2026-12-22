import type { jsPDF } from "jspdf";

/**
 * Sending a document's PDF itself on WhatsApp, not a link to it.
 *
 * Every PDF builder ends in `savePdf`, which normally downloads the file.
 * `capturePdf` runs a builder with that download swapped for a hand-back, so
 * the very same marksheet, certificate or admit card can be shared as a file
 * without a second copy of how it is drawn.
 */

let sink: ((file: File) => void) | null = null;

const cleanName = (name: string) => {
  const safe = name.replace(/[^a-z0-9._-]+/gi, "-");
  return /\.pdf$/i.test(safe) ? safe : `${safe}.pdf`;
};

/** The one way the document builders hand over a finished PDF. */
export function savePdf(doc: jsPDF, name: string) {
  const fileName = cleanName(name);
  if (sink) {
    sink(new File([doc.output("blob")], fileName, { type: "application/pdf" }));
    return;
  }
  doc.save(fileName);
}

/** Runs a builder and returns the PDF it made instead of downloading it. */
export async function capturePdf(build: () => Promise<unknown> | unknown): Promise<File> {
  if (sink) throw new Error("Another PDF is still being prepared. Try again in a moment.");
  let made: File | null = null;
  sink = (file) => { made = file; };
  try {
    await build();
  } finally {
    sink = null;
  }
  if (!made) throw new Error("The PDF could not be made.");
  return made;
}

/** Runs several builders one after another; one PDF each, in order. */
export async function capturePdfs(builds: Array<() => Promise<unknown> | unknown>): Promise<File[]> {
  const files: File[] = [];
  for (const build of builds) files.push(await capturePdf(build));
  return files;
}

/** True where the device can hand these files to WhatsApp (phones, and most desktops). */
export function canShareFile(file: File | File[]): boolean {
  const files = Array.isArray(file) ? file : [file];
  return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files });
}

export type ShareOutcome = "shared" | "cancelled" | "needs-tap" | "downloaded";

/** Downloads the file, for devices that cannot share one. */
export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A mobile number as WhatsApp wants it (country code, digits only), or "" when it is not one. */
export function whatsappNumber(phone?: string | null) {
  const digits = (phone || "").replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : "";
}

/** wa.me with the message filled in: to the number when there is one. */
export function whatsappTextLink(text: string, phone?: string | null) {
  return `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`;
}

/** WhatsApp Web's chat with the number, for a computer without the WhatsApp app. */
export function whatsappWebLink(text: string, phone: string) {
  return `https://web.whatsapp.com/send?phone=${whatsappNumber(phone)}&text=${encodeURIComponent(text)}`;
}

const isPhone = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

/**
 * Opens WhatsApp straight on this number's chat with the message typed in. A
 * computer goes to the WhatsApp app (whatsapp://), a phone through wa.me,
 * which the phone hands to the app. Neither can carry a file: the PDF is
 * downloaded beside it, to drop into the chat.
 */
export function openWhatsAppChat(text: string, phone: string) {
  const to = whatsappNumber(phone);
  if (isPhone()) {
    window.open(`https://wa.me/${to}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  } else {
    window.location.href = `whatsapp://send?phone=${to}&text=${encodeURIComponent(text)}`;
  }
}

/**
 * Opens the share sheet with the PDF and the message under it; the person
 * picks WhatsApp and the chat. A device that cannot share files gets the PDF
 * downloaded and WhatsApp opened with the message, to attach it there.
 *
 * Making the PDF can take long enough that the browser no longer counts the
 * share as following the click; "needs-tap" says so, and a second tap shares
 * the file that is now ready.
 */
export async function sharePdf(file: File | File[], text: string, phone?: string | null): Promise<ShareOutcome> {
  const files = Array.isArray(file) ? file : [file];
  if (canShareFile(files)) {
    try {
      await navigator.share({ files, text, title: files[0]?.name });
      return "shared";
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      if (name === "AbortError") return "cancelled";
      if (name === "NotAllowedError") return "needs-tap";
      throw e;
    }
  }
  files.forEach(downloadFile);
  window.open(whatsappTextLink(text, phone), "_blank", "noopener,noreferrer");
  return "downloaded";
}
