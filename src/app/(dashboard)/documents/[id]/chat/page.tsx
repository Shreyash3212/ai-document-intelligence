import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AskForm } from "@/components/chat/AskForm";
import { ConversationList } from "@/components/chat/ConversationList";
import { IndexButton } from "@/components/documents/IndexButton";
import { RefreshWhileProcessing } from "@/components/documents/RefreshWhileProcessing";
import { Card } from "@/components/ui/Card";
import { env } from "@/config/env";
import { requireSession } from "@/lib/session";
import { getDocumentDetailForUser } from "@/services/documents/queries";
import { getInputLimits } from "@/services/ai";
import { listConversation } from "@/services/qa/queries";

export const metadata: Metadata = {
  title: "Ask your document | DocIntelAI",
};

type PageProps = { params: Promise<{ id: string }> };

async function ChatContent({ params }: PageProps) {
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const { user } = await requireSession();
  const document = await getDocumentDetailForUser(user.id, id);

  if (!document) {
    notFound();
  }

  const isRag = env.QA_MODE === "rag";
  const isTooLong =
    !isRag &&
    document.charCount !== null &&
    document.charCount > getInputLimits().fullQaChars;
  const isReady =
    document.status === "processed" &&
    !isTooLong &&
    (!isRag || document.indexStatus === "indexed");
  const items = isReady ? await listConversation(user.id, id) : [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/documents/${id}`}
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          ← Back to document
        </Link>
        <h1 className="mt-2 break-words text-2xl font-bold text-slate-900">
          Ask: {document.originalName}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Each question is answered independently, using only this document.
        </p>
      </div>

      {document.status !== "processed" ? (
        <Card>
          <p className="text-sm text-slate-700">
            Text must be extracted before you can ask questions about this
            document.
          </p>
        </Card>
      ) : isTooLong ? (
        <Card>
          <p className="text-sm text-slate-700">
            This document is too long for full-document question answering.
          </p>
        </Card>
      ) : isRag && document.indexStatus === "indexing" ? (
        <Card>
          <RefreshWhileProcessing message="Preparing your document for questions. This can take a minute for long documents..." />
        </Card>
      ) : isRag && document.indexStatus !== "indexed" ? (
        <Card>
          <p className="mb-4 text-sm text-slate-700">
            This document needs to be prepared before you can ask questions
            about it.
          </p>
          {document.indexStatus === "failed" && document.indexError && (
            <p role="alert" className="mb-4 text-sm text-red-700">
              {document.indexError}
            </p>
          )}
          <IndexButton
            documentId={id}
            isRetry={document.indexStatus === "failed"}
          />
        </Card>
      ) : (
        <>
          <ConversationList items={items} />
          <Card>
            <AskForm documentId={id} />
          </Card>
        </>
      )}
    </div>
  );
}

export default function ChatPage({ params }: PageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
      <ChatContent params={params} />
    </Suspense>
  );
}