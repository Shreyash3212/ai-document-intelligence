import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentTable } from "@/components/dashboard/DocumentTable";
import { requireSession } from "@/lib/session";
import { listDocumentsForUser } from "@/services/documents/queries";
import { UploadForm } from "@/components/documents/UploadForm";

export const metadata: Metadata = {
  title: "Documents | DocIntelAI",
};

async function DocumentsContent() {
  const { user } = await requireSession();
  const documents = await listDocumentsForUser(user.id);

  return <DocumentTable documents={documents} />;
}

export default function DocumentsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Documents</h1>
      <UploadForm />
      <Suspense
        fallback={<p className="text-sm text-slate-500">Loading documents...</p>}
      >
        <DocumentsContent />
      </Suspense>
    </div>
  );
}