import type { ReactNode } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { requireSession } from "@/lib/session";

export async function DashboardShell({ children }: { children: ReactNode }) {
  const { user } = await requireSession();

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <Sidebar userName={user.name} userEmail={user.email} />
      <main className="flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}