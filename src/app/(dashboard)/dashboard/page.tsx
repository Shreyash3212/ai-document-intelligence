import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentTable } from "@/components/dashboard/DocumentTable";
import { StatCard } from "@/components/dashboard/StatCard";
import { requireSession } from "@/lib/session";
import {
  getDocumentStats,
  listDocumentsForUser,
} from "@/services/documents/queries";

export const metadata: Metadata = {
  title: "Dashboard | DocIntelAI",
};

async function DashboardContent() {
  const { user } = await requireSession();

  const [stats, recent] = await Promise.all([
    getDocumentStats(user.id),
    listDocumentsForUser(user.id, 5),
  ]);

  return (
    <>
      <section
        aria-label="Document statistics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard label="Total documents" value={stats.total} />
        <StatCard label="Processed" value={stats.processed} />
        <StatCard label="Processing" value={stats.processing} />
        <StatCard label="Failed" value={stats.failed} />
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Recent documents
        </h2>
        <DocumentTable documents={recent} />
      </section>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
      <Suspense
        fallback={<p className="text-sm text-slate-500">Loading dashboard...</p>}
      >
        <DashboardContent />
      </Suspense>
    </div>
  );
}