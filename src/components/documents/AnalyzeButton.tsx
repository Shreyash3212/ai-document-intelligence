"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

type AnalyzeButtonProps = {
  documentId: string;
  isRetry: boolean;
};

export function AnalyzeButton({ documentId, isRetry }: AnalyzeButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/documents/${documentId}/analyze`, {
        method: "POST",
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(body?.error ?? "Could not start the analysis.");
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setIsPending(false);
      router.refresh();
    }
  }

  return (
    <div className="space-y-2">
      <Button onClick={handleClick} disabled={isPending}>
        {isPending ? "Starting..." : isRetry ? "Retry analysis" : "Analyze with AI"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}