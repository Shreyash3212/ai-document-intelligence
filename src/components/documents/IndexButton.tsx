"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

type IndexButtonProps = {
  documentId: string;
  isRetry: boolean;
};

export function IndexButton({ documentId, isRetry }: IndexButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/documents/${documentId}/index`, {
        method: "POST",
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(body?.error ?? "Could not start preparing the document.");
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
        {isPending ? "Starting..." : isRetry ? "Retry" : "Prepare for questions"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}