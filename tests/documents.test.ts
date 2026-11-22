import { describe, it, expect } from "vitest";
import {
  UploadDocumentSchema,
  CompleteDocumentUploadSchema,
  ListDocumentsQuerySchema,
  MAX_FILE_SIZE_BYTES,
} from "@/schemas/documents";
import { hasPermission } from "@/lib/auth/rbac";

describe("Document Pipeline & Storage Scoping", () => {
  describe("UploadDocumentSchema Validation", () => {
    it("accepts valid PDF, Markdown, and Text files within size limits", () => {
      const pdf = UploadDocumentSchema.parse({
        filename: "architecture-spec.pdf",
        mimeType: "application/pdf",
        fileSize: 1024 * 500, // 500 KB
      });
      expect(pdf.filename).toBe("architecture-spec.pdf");
      expect(pdf.mimeType).toBe("application/pdf");

      const md = UploadDocumentSchema.parse({
        filename: "README.md",
        mimeType: "text/markdown",
        fileSize: 1024 * 10,
      });
      expect(md.mimeType).toBe("text/markdown");

      const txt = UploadDocumentSchema.parse({
        filename: "notes.txt",
        mimeType: "text/plain",
        fileSize: 1024,
      });
      expect(txt.mimeType).toBe("text/plain");
    });

    it("rejects unsupported MIME types", () => {
      expect(() =>
        UploadDocumentSchema.parse({
          filename: "malicious.exe",
          mimeType: "application/x-msdownload",
          fileSize: 1000,
        })
      ).toThrow("Supported formats are PDF, Markdown (.md), and Text (.txt)");

      expect(() =>
        UploadDocumentSchema.parse({
          filename: "archive.zip",
          mimeType: "application/zip",
          fileSize: 1000,
        })
      ).toThrow();
    });

    it("rejects files exceeding the 25MB limit", () => {
      expect(() =>
        UploadDocumentSchema.parse({
          filename: "massive-manual.pdf",
          mimeType: "application/pdf",
          fileSize: MAX_FILE_SIZE_BYTES + 1,
        })
      ).toThrow("File size exceeds the 25MB limit");
    });

    it("rejects 0-byte empty files", () => {
      expect(() =>
        UploadDocumentSchema.parse({
          filename: "empty.pdf",
          mimeType: "application/pdf",
          fileSize: 0,
        })
      ).toThrow();
    });
  });

  describe("CompleteDocumentUploadSchema", () => {
    it("validates UUID document ID format", () => {
      const valid = CompleteDocumentUploadSchema.parse({
        documentId: "123e4567-e89b-12d3-a456-426614174000",
        checksum: "sha256-abc123xyz",
      });
      expect(valid.documentId).toBe("123e4567-e89b-12d3-a456-426614174000");
    });

    it("rejects invalid document IDs", () => {
      expect(() =>
        CompleteDocumentUploadSchema.parse({
          documentId: "not-a-uuid",
        })
      ).toThrow("Invalid document ID");
    });
  });

  describe("ListDocumentsQuerySchema", () => {
    it("parses defaults and handles pagination cursor", () => {
      const parsed = ListDocumentsQuerySchema.parse({});
      expect(parsed.limit).toBe(20);
      expect(parsed.status).toBeUndefined();

      const withFilter = ListDocumentsQuerySchema.parse({
        limit: "50",
        status: "COMPLETED",
        search: "system",
      });
      expect(withFilter.limit).toBe(50);
      expect(withFilter.status).toBe("COMPLETED");
      expect(withFilter.search).toBe("system");
    });

    it("enforces pagination bounds", () => {
      expect(() => ListDocumentsQuerySchema.parse({ limit: 0 })).toThrow();
      expect(() => ListDocumentsQuerySchema.parse({ limit: 101 })).toThrow();
    });
  });

  describe("Document Permissions Matrix", () => {
    it("allows OWNER, ADMIN, and MEMBER to upload documents", () => {
      expect(hasPermission("OWNER", "documents:upload")).toBe(true);
      expect(hasPermission("ADMIN", "documents:upload")).toBe(true);
      expect(hasPermission("MEMBER", "documents:upload")).toBe(true);
      expect(hasPermission("VIEWER", "documents:upload")).toBe(false);
    });

    it("allows only OWNER and ADMIN to delete documents", () => {
      expect(hasPermission("OWNER", "documents:delete")).toBe(true);
      expect(hasPermission("ADMIN", "documents:delete")).toBe(true);
      expect(hasPermission("MEMBER", "documents:delete")).toBe(false);
      expect(hasPermission("VIEWER", "documents:delete")).toBe(false);
    });

    it("allows all roles to read documents", () => {
      expect(hasPermission("OWNER", "documents:read")).toBe(true);
      expect(hasPermission("ADMIN", "documents:read")).toBe(true);
      expect(hasPermission("MEMBER", "documents:read")).toBe(true);
      expect(hasPermission("VIEWER", "documents:read")).toBe(true);
    });
  });
});

