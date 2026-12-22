import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { capturePdfs, downloadFile, openWhatsAppChat, sharePdf, whatsappNumber, whatsappWebLink, type ShareOutcome } from "@/lib/pdfShare";

type ShareRequest = {
  /** Builds the PDF exactly as its Download button does; several builders share several PDFs at once. */
  build: (() => Promise<unknown> | unknown) | Array<() => Promise<unknown> | unknown>;
  /** The message sent under the PDF. */
  text: string;
  /**
   * The student's number. With one, WhatsApp opens straight on their chat and
   * the PDF is downloaded to drop in; without, the share sheet asks for a chat.
   */
  phone?: string | null;
};

/**
 * "Share on WhatsApp" for any document: makes the PDF, then shares the whole
 * file with the message under it. Says what happened, including the one case
 * the browser needs a second tap for.
 */
export function useWhatsAppPdf() {
  const { toast } = useToast();
  const [sharing, setSharing] = useState(false);

  const report = (outcome: ShareOutcome, file: File[], req: ShareRequest) => {
    if (outcome === "downloaded") {
      toast({ title: file.length > 1 ? "PDFs downloaded" : "PDF downloaded", description: "WhatsApp is opening with the message. Attach the downloaded PDF in the chat." });
    } else if (outcome === "needs-tap") {
      toast({
        title: "PDF is ready",
        description: "Tap Share to send it on WhatsApp.",
        action: (
          <ToastAction altText="Share the PDF" data-perm-ignore onClick={() => void sharePdf(file, req.text, req.phone).then((o) => o !== "needs-tap" && report(o, file, req)).catch(fail)}>
            Share
          </ToastAction>
        ),
      });
    }
  };

  const fail = (e: unknown) =>
    toast({ title: "Could not share the PDF", description: e instanceof Error ? e.message : "", variant: "destructive" });

  const share = async (req: ShareRequest) => {
    if (sharing) return;
    setSharing(true);
    try {
      const files = await capturePdfs(Array.isArray(req.build) ? req.build : [req.build]);
      if (whatsappNumber(req.phone)) {
        files.forEach(downloadFile);
        openWhatsAppChat(req.text, req.phone as string);
        toast({
          title: `WhatsApp is opening on ${req.phone}`,
          description: `${files.length > 1 ? `${files.length} PDFs are` : "The PDF is"} downloaded. Drag ${files.length > 1 ? "them" : "it"} from the downloads into the chat, or tap the paperclip and pick ${files.length > 1 ? "them" : "it"}, then send.`,
          action: (
            <ToastAction altText="Open WhatsApp Web instead" data-perm-ignore onClick={() => window.open(whatsappWebLink(req.text, req.phone as string), "_blank", "noopener,noreferrer")}>
              WhatsApp Web
            </ToastAction>
          ),
        });
        return;
      }
      report(await sharePdf(files, req.text, req.phone), files, req);
    } catch (e) {
      fail(e);
    } finally {
      setSharing(false);
    }
  };

  return { share, sharing };
}

/** The message under a shared document: what it is, whose, and from where. */
export function shareCaption(kind: string, name: string, detail?: string | null, institute?: string | null) {
  const parts = [`This is the ${kind} of ${name || "the student"}${detail ? ` (${detail})` : ""}.`];
  if (institute) parts.push(`- ${institute}`);
  return parts.join("\n");
}
