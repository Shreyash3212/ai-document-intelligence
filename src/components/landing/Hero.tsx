import { ButtonLink } from "@/components/ui/Button";

export function Hero() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
      <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-indigo-600">
        AI Document Intelligence
      </p>
      <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
        Understand any document in seconds
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
        Upload a PDF, DOCX, or TXT file. Get a summary, key dates, action items,
        and entities, then ask questions and get answers grounded in your
        document.
      </p>
      <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <ButtonLink href="/register" size="lg">
          Start for free
        </ButtonLink>
        <ButtonLink href="#how-it-works" variant="secondary" size="lg">
          See how it works
        </ButtonLink>
      </div>
    </section>
  );
}