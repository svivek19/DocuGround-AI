import { z } from "zod";

export const CreateChunkSchema = z.object({
  documentId: z.string().uuid("Invalid document ID"),
  workspaceId: z.string().uuid("Invalid workspace ID"),
  chunkIndex: z.number().int().min(0, "Chunk index must be non-negative"),
  content: z.string().min(1, "Chunk content cannot be empty"),
  pageNumber: z.number().int().positive().nullable().optional(),
  tokenCount: z.number().int().min(0).default(0),
  embedding: z.array(z.number()).length(768).nullable().optional(),
  metadata: z.record(z.any()).default({}),
});

export type CreateChunkSchemaInput = z.infer<typeof CreateChunkSchema>;

export const SearchQuerySchema = z.object({
  query: z.string().trim().min(1, "Search query cannot be empty").max(1000, "Query too long"),
  matchThreshold: z.coerce.number().min(0).max(1).default(0.5),
  matchCount: z.coerce.number().int().min(1).max(50).default(10),
});

export type SearchQueryInput = z.infer<typeof SearchQuerySchema>;

