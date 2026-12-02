"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type RefreshWhileProcessingProps = {
  message?: string;
  intervalMs?: number;
};

export function RefreshWhileProcessing({
  message = "Analyzing your document. This can take a minute for long documents...",
  intervalMs = 3000,
}: RefreshWhileProcessingProps) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(timer);
  }, [router, intervalMs]);

  return (
    <p role="status" className="text-sm text-slate-600">
      {message}
    </p>
  );
}