CREATE TYPE "public"."analysis_status" AS ENUM('processing', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "document_analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"status" "analysis_status" DEFAULT 'processing' NOT NULL,
	"error_message" text,
	"result" jsonb,
	"model" text,
	"prompt_version" text,
	"chunk_count" integer,
	"analyzed_chars" integer,
	"total_chars" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_analyses_document_id_unique" UNIQUE("document_id")
);
--> statement-breakpoint
ALTER TABLE "document_analyses" ADD CONSTRAINT "document_analyses_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_analyses" ADD CONSTRAINT "document_analyses_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "document_analyses_user_idx" ON "document_analyses" USING btree ("user_id");