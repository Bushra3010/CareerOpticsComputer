import { describe, expect, it } from "vitest";
import { shrinkImage } from "@/lib/export";

/**
 * Big photos are shrunk before they are saved inside a record (a request of
 * eight full-size phone photos was dropped by the server as "Failed to
 * fetch"). What must never be touched: documents, small files, GIFs, SVGs.
 */
const fileOf = (type: string, size: number) => new File([new Uint8Array(size)], "x", { type });

describe("shrinkImage", () => {
  it("leaves a PDF, a small photo, a GIF and an SVG as they are", async () => {
    const url = "data:application/pdf;base64,AAAA";
    expect(await shrinkImage(fileOf("application/pdf", 4_000_000), url)).toBe(url);
    expect(await shrinkImage(fileOf("image/jpeg", 100_000), "data:image/jpeg;base64,AA")).toBe("data:image/jpeg;base64,AA");
    expect(await shrinkImage(fileOf("image/gif", 4_000_000), "data:image/gif;base64,AA")).toBe("data:image/gif;base64,AA");
    expect(await shrinkImage(fileOf("image/svg+xml", 4_000_000), "data:image/svg+xml;base64,AA")).toBe("data:image/svg+xml;base64,AA");
  });

  it("keeps the original when the photo cannot be read", async () => {
    const broken = "data:image/jpeg;base64,not-a-photo";
    expect(await shrinkImage(fileOf("image/jpeg", 4_000_000), broken, 50)).toBe(broken);
  });
});
