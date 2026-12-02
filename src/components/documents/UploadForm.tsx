"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const MAX_BYTES = 10 * 1024 * 1024;

export function UploadForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const file = new FormData(event.currentTarget).get("file");

    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a non-empty file first.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setError("This file is too large. The maximum size is 10 MB.");
      return;
    }

    setIsUploading(true);

    try {
      const body = new FormData();
      body.append("file", file);

      const response = await fetch("/api/documents", { method: "POST", body });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
        document?: { id: string };
      } | null;

      if (!response.ok || !result?.document) {
        setError(result?.error ?? "Upload failed. Please try again.");
        return;
      }

      formRef.current?.reset();
      setSuccess(`Uploaded ${file.name}. Extracting text...`);

      const processResponse = await fetch(
        `/api/documents/${result.document.id}/process`,
        { method: "POST" },
      );

      if (processResponse.ok) {
        setSuccess(`Processed ${file.name}.`);
      } else {
        const processResult = (await processResponse.json().catch(() => null)) as {
          error?: string;
        } | null;
        setSuccess(null);
        setError(
          `Uploaded ${file.name}, but processing failed: ${processResult?.error ?? "please try again."}`,
        );
      }

      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <Card>
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="file" className="block text-sm font-medium text-slate-700">
            Upload a document
          </label>
          <input
            id="file"
            name="file"
            type="file"
            accept=".pdf,.docx,.txt"
            className="mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
          />
          <p className="mt-1 text-xs text-slate-500">
            PDF, DOCX, or TXT. Up to 10 MB.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
            {success}
          </p>
        )}

        <Button type="submit" disabled={isUploading}>
          {isUploading ? "Working..." : "Upload"}
        </Button>
      </form>
    </Card>
  );
}