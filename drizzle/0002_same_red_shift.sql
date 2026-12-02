ALTER TABLE "documents" ADD COLUMN "extracted_text" text;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "char_count" integer;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "page_count" integer;