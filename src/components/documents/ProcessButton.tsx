"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

type ProcessButtonProps = {
  documentId: string;
  isRetry: boolean;
};

export function ProcessButton({ documentId, isRetry }: ProcessButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleClick() {
    setIsPending(true);
    try {
      await fetch(`/api/documents/${documentId}/process`, { method: "POST" });
    } finally {
      setIsPending(false);
      router.refresh();
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleClick}
      disabled={isPending}
    >
      {isPending ? "Processing..." : isRetry ? "Retry" : "Process"}
    </Button>
  );
}