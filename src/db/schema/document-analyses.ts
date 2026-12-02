import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { documents } from "./documents";

export const analysisStatus = pgEnum("analysis_status", [
  "processing",
  "completed",
  "failed",
]);

export const documentAnalyses = pgTable(
  "document_analyses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .unique()
      .references(() => documents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: analysisStatus("status").notNull().default("processing"),
    errorMessage: text("error_message"),
    result: jsonb("result"),
    model: text("model"),
    promptVersion: text("prompt_version"),
    chunkCount: integer("chunk_count"),
    analyzedChars: integer("analyzed_chars"),
    totalChars: integer("total_chars"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("document_analyses_user_idx").on(table.userId)],
);