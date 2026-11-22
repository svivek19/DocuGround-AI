import { z } from "zod";

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "text/markdown",
  "text/plain",
] as const;

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const UploadDocumentSchema = z.object({
  filename: z.string().min(1, "Filename is required").max(255, "Filename too long"),
  mimeType: z.enum(ALLOWED_MIME_TYPES, {
    errorMap: () => ({ message: "Supported formats are PDF, Markdown (.md), and Text (.txt)" }),
  }),
  fileSize: z
    .number()
    .positive("File size must be greater than 0")
    .max(MAX_FILE_SIZE_BYTES, "File size exceeds the 25MB limit"),
  checksum: z.string().optional(),
});

export type UploadDocumentInput = z.infer<typeof UploadDocumentSchema>;

export const CompleteDocumentUploadSchema = z.object({
  documentId: z.string().uuid("Invalid document ID"),
  checksum: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export type CompleteDocumentUploadInput = z.infer<typeof CompleteDocumentUploadSchema>;

export const ListDocumentsQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  cursor: z.string().optional(),
  status: z
    .enum(["UPLOADED", "QUEUED", "PROCESSING", "COMPLETED", "FAILED", "DELETING"])
    .optional(),
  search: z.string().optional(),
});

export type ListDocumentsQuery = z.infer<typeof ListDocumentsQuerySchema>;

