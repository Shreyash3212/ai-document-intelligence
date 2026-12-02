import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import type { Analysis, AnalysisEntity } from "@/services/analysis/schema";

const ENTITY_LABELS: Record<AnalysisEntity["type"], string> = {
  person: "People",
  organization: "Organizations",
  location: "Locations",
  amount: "Amounts",
  other: "Other",
};

const ENTITY_ORDER = Object.keys(ENTITY_LABELS) as AnalysisEntity["type"][];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </Card>
  );
}

function Empty() {
  return <p className="text-sm text-slate-500">None found.</p>;
}

function BulletList({ items }: { items: string[] }) {
  if (items.length === 0) return <Empty />;

  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export function AnalysisResults({ analysis }: { analysis: Analysis }) {
  return (
    <div className="space-y-4">
      <Section title="Summary">
        <p className="text-sm leading-relaxed text-slate-700">{analysis.summary}</p>
      </Section>

      <Section title="Key points">
        <BulletList items={analysis.keyPoints} />
      </Section>

      <Section title="Important information">
        <BulletList items={analysis.importantInformation} />
      </Section>

      <Section title="Important dates">
        {analysis.importantDates.length === 0 ? (
          <Empty />
        ) : (
          <ul className="space-y-2 text-sm text-slate-700">
            {analysis.importantDates.map((item, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-slate-900">{item.date}</span>
                <span>{item.description}</span>
                {item.isDeadline && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Deadline
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Action items">
        {analysis.actionItems.length === 0 ? (
          <Empty />
        ) : (
          <ul className="space-y-2 text-sm text-slate-700">
            {analysis.actionItems.map((item, index) => (
              <li key={index}>
                <p className="font-medium text-slate-900">{item.task}</p>
                {(item.owner || item.dueDate) && (
                  <p className="text-slate-500">
                    {item.owner && <>Owner: {item.owner}</>}
                    {item.owner && item.dueDate && " · "}
                    {item.dueDate && <>Due: {item.dueDate}</>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Entities">
        {analysis.entities.length === 0 ? (
          <Empty />
        ) : (
          <div className="space-y-4">
            {ENTITY_ORDER.map((type) => {
              const items = analysis.entities.filter((entity) => entity.type === type);
              if (items.length === 0) return null;

              return (
                <div key={type}>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {ENTITY_LABELS[type]}
                  </h3>
                  <ul className="mt-1 space-y-1 text-sm text-slate-700">
                    {items.map((entity, index) => (
                      <li key={index}>
                        <span className="font-medium">{entity.name}</span>
                        {entity.context && (
                          <span className="text-slate-500"> — {entity.context}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Keywords">
        {analysis.keywords.length === 0 ? (
          <Empty />
        ) : (
          <ul className="flex flex-wrap gap-2">
            {analysis.keywords.map((keyword, index) => (
              <li
                key={index}
                className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700"
              >
                {keyword}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}