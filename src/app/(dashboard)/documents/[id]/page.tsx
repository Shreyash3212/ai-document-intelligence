import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AnalysisResults } from "@/components/documents/AnalysisResults";
import { AnalyzeButton } from "@/components/documents/AnalyzeButton";
import { RefreshWhileProcessing } from "@/components/documents/RefreshWhileProcessing";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatBytes, formatDate } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getAnalysisForUser } from "@/services/analysis/queries";
import { getDocumentDetailForUser } from "@/services/documents/queries";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Document | DocIntelAI",
};

type PageProps = { params: Promise<{ id: string }> };

async function DocumentContent({ params }: PageProps) {
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const { user } = await requireSession();
  const [document, analysis] = await Promise.all([
    getDocumentDetailForUser(user.id, id),
    getAnalysisForUser(user.id, id),
  ]);

  if (!document) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/documents"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          ← Back to documents
        </Link>
        <h1 className="mt-2 break-words text-2xl font-bold text-slate-900">
          {document.originalName}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <StatusBadge status={document.status} />
          <span>{document.fileType.toUpperCase()}</span>
          <span>{formatBytes(document.sizeBytes)}</span>
          <span>Uploaded {formatDate(document.createdAt)}</span>
          {document.pageCount !== null && <span>{document.pageCount} pages</span>}
          {document.charCount !== null && (
            <span>{document.charCount.toLocaleString("en-US")} characters</span>
          )}
        </div>
        {document.status === "processed" && (
          <div className="mt-4">
            <ButtonLink
              href={`/documents/${document.id}/chat`}
              variant="secondary"
              size="sm"
            >
              Ask questions
            </ButtonLink>
          </div>
        )}
      </div>

      {document.status !== "processed" ? (
        <Card>
          <p className="text-sm text-slate-700">
            Text must be extracted before this document can be analyzed.
          </p>
          {document.status === "failed" && document.errorMessage && (
            <p className="mt-2 text-sm text-red-700">{document.errorMessage}</p>
          )}
          <Link
            href="/documents"
            className="mt-3 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Go to the documents list to process it
          </Link>
        </Card>
      ) : !analysis ? (
        <Card>
          <p className="mb-4 text-sm text-slate-700">
            Generate a summary, key points, dates, action items, entities, and
            keywords for this document.
          </p>
          <AnalyzeButton documentId={document.id} isRetry={false} />
        </Card>
      ) : analysis.status === "processing" ? (
        <Card>
          <RefreshWhileProcessing />
        </Card>
      ) : analysis.status === "failed" ? (
        <Card>
          <p role="alert" className="mb-4 text-sm text-red-700">
            {analysis.errorMessage ?? "The analysis failed."}
          </p>
          <AnalyzeButton documentId={document.id} isRetry />
        </Card>
      ) : analysis.analysis ? (
        <>
          {analysis.isPartial && analysis.analyzedChars !== null && analysis.totalChars !== null && (
            <p
              role="note"
              className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"
            >
              This document is very long. The analysis covers the first{" "}
              {analysis.analyzedChars.toLocaleString("en-US")} of{" "}
              {analysis.totalChars.toLocaleString("en-US")} characters.
            </p>
          )}
          <AnalysisResults analysis={analysis.analysis} />
        </>
      ) : (
        <Card>
          <p className="text-sm text-slate-700">
            {analysis.hasUnreadableResult
              ? "The stored analysis was created with an older format and can't be displayed."
              : "No analysis result is available."}
          </p>
        </Card>
      )}
    </div>
  );
}

export default function DocumentPage({ params }: PageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading document...</p>}>
      <DocumentContent params={params} />
    </Suspense>
  );
}