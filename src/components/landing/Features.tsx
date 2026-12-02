import { Card } from "@/components/ui/Card";

const features = [
  {
    title: "Instant summaries",
    description:
      "An executive summary and key points for every document you upload.",
  },
  {
    title: "Key information extraction",
    description:
      "Dates, names, organizations, locations, amounts, and deadlines pulled out automatically.",
  },
  {
    title: "Action items",
    description:
      "Spot the tasks and follow-ups hidden inside long documents.",
  },
  {
    title: "Ask your document",
    description:
      "Ask questions in plain language. Answers come only from your document.",
  },
  {
    title: "Private by design",
    description:
      "Each account only ever sees its own documents and results.",
  },
  {
    title: "PDF, DOCX, and TXT",
    description:
      "The common formats are supported, with validation for bad or oversized files.",
  },
];

export function Features() {
  return (
    <section id="features" className="bg-slate-50 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-center text-3xl font-bold text-slate-900">
          Everything you need to analyze documents
        </h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title}>
              <h3 className="text-lg font-semibold text-slate-900">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                {feature.description}
              </p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}