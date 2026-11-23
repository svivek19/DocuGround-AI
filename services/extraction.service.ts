import { extractText } from "unpdf";

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface ExtractedDocument {
  text: string;
  pages: ExtractedPage[];
  totalPages: number;
  metadata: {
    filename: string;
    mimeType: string;
    charCount: number;
    isScannedOrEmpty: boolean;
  };
}

export class ExtractionService {
  /**
   * Normalizes raw text by harmonizing line breaks and excessive whitespace
   */
  private static cleanText(text: string): string {
    return text
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/\u0000/g, "") // strip null bytes
      .replace(/[ \t]+/g, " ") // normalize horizontal spaces
      .replace(/\n{3,}/g, "\n\n") // collapse excessive blank lines
      .trim();
  }

  /**
   * Extracts text and structured page content from a file buffer
   */
  static async extractFromFile(
    buffer: Buffer | ArrayBuffer,
    mimeType: string,
    filename: string
  ): Promise<ExtractedDocument> {
    const uint8Array =
      buffer instanceof Buffer
        ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
        : new Uint8Array(buffer);

    if (uint8Array.byteLength === 0) {
      throw new Error(`File "${filename}" is empty (0 bytes).`);
    }

    if (mimeType === "application/pdf" || filename.toLowerCase().endsWith(".pdf")) {
      return this.extractFromPdf(uint8Array, filename);
    }

    if (
      mimeType === "text/markdown" ||
      filename.toLowerCase().endsWith(".md") ||
      mimeType === "text/plain" ||
      filename.toLowerCase().endsWith(".txt")
    ) {
      return this.extractFromText(uint8Array, mimeType, filename);
    }

    throw new Error(
      `Unsupported file format for extraction: "${mimeType}". Only PDF, Markdown (.md), and Text (.txt) are supported.`
    );
  }

  /**
   * Extracts page-by-page text from a PDF buffer
   */
  private static async extractFromPdf(
    data: Uint8Array,
    filename: string
  ): Promise<ExtractedDocument> {
    try {
      const { totalPages, text } = await extractText(data, { mergePages: false });

      const pages: ExtractedPage[] = [];
      let fullText = "";

      for (let i = 0; i < totalPages; i++) {
        const rawPage = text[i] || "";
        const cleaned = this.cleanText(rawPage);
        if (cleaned.length > 0) {
          pages.push({
            pageNumber: i + 1,
            text: cleaned,
          });
          fullText += (fullText ? "\n\n" : "") + cleaned;
        }
      }

      const isScannedOrEmpty = fullText.length === 0;

      if (isScannedOrEmpty) {
        throw new Error(
          `No readable text could be extracted from "${filename}". The PDF might be scanned, image-only, or password-protected.`
        );
      }

      return {
        text: fullText,
        pages,
        totalPages: totalPages || 1,
        metadata: {
          filename,
          mimeType: "application/pdf",
          charCount: fullText.length,
          isScannedOrEmpty: false,
        },
      };
    } catch (err: any) {
      if (err.message && err.message.includes("No readable text")) {
        throw err;
      }
      throw new Error(`Failed to parse PDF "${filename}": ${err.message || err}`);
    }
  }

  /**
   * Extracts text from UTF-8 Markdown or Plain Text buffer
   */
  private static extractFromText(
    data: Uint8Array,
    mimeType: string,
    filename: string
  ): ExtractedDocument {
    const decoder = new TextDecoder("utf-8");
    const raw = decoder.decode(data);
    const cleaned = this.cleanText(raw);

    if (cleaned.length === 0) {
      throw new Error(`File "${filename}" contains no text.`);
    }

    return {
      text: cleaned,
      pages: [
        {
          pageNumber: 1,
          text: cleaned,
        },
      ],
      totalPages: 1,
      metadata: {
        filename,
        mimeType: mimeType.includes("markdown") ? "text/markdown" : "text/plain",
        charCount: cleaned.length,
        isScannedOrEmpty: false,
      },
    };
  }
}

