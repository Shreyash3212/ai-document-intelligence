import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatBytes, formatDate } from "@/lib/format";
import type { DocumentSummary } from "@/services/documents/queries";
import { ProcessButton } from "@/components/documents/ProcessButton";
import Link from "next/link";

export function DocumentTable({ documents }: { documents: DocumentSummary[] }) {
  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="font-medium text-slate-900">No documents yet</p>
        <p className="mt-1 text-sm text-slate-500">
          Document upload arrives in the next phase. Your files will appear
          here.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Name</th>
            <th scope="col" className="px-4 py-3 font-medium">Type</th>
            <th scope="col" className="px-4 py-3 font-medium">Size</th>
            <th scope="col" className="px-4 py-3 font-medium">Uploaded</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3 font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {documents.map((doc) => (
            <tr key={doc.id}>
              <td className="px-4 py-3 font-medium text-slate-900">
                <Link
                  href={`/documents/${doc.id}`}
                  className="hover:text-indigo-700 hover:underline"
                >
                  {doc.originalName}
                </Link>
              </td>
              <td className="px-4 py-3 text-slate-600">
                {doc.fileType.toUpperCase()}
              </td>
              <td className="px-4 py-3 text-slate-600">
                {formatBytes(doc.sizeBytes)}
              </td>
              <td className="px-4 py-3 text-slate-600">
                {formatDate(doc.createdAt)}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={doc.status} />
                {doc.status === "failed" && doc.errorMessage && (
                  <p className="mt-1 max-w-xs text-xs text-red-600">
                    {doc.errorMessage}
                  </p>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-3">
                  {(doc.status === "uploaded" || doc.status === "failed") && (
                    <ProcessButton
                      documentId={doc.id}
                      isRetry={doc.status === "failed"}
                    />
                  )}
                  <a
                    href={`/api/documents/${doc.id}/download`}
                    className="font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Download
                  </a>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}