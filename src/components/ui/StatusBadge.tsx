import { cn } from "@/lib/cn";

export type DocumentStatus =
  | "uploaded"
  | "processing"
  | "processed"
  | "failed";

const styles: Record<DocumentStatus, string> = {
  uploaded: "bg-slate-100 text-slate-700",
  processing: "bg-amber-100 text-amber-800",
  processed: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
};

const labels: Record<DocumentStatus, string> = {
  uploaded: "Uploaded",
  processing: "Processing",
  processed: "Processed",
  failed: "Failed",
};

export function StatusBadge({ status }: { status: DocumentStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
        styles[status],
      )}
    >
      {labels[status]}
    </span>
  );
}