import type { ConversationItem } from "@/services/qa/queries";

export function ConversationList({ items }: { items: ConversationItem[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="font-medium text-slate-900">No questions yet</p>
        <p className="mt-1 text-sm text-slate-500">
          Ask something about this document. Answers come only from its
          contents, and you&apos;ll be told when the information isn&apos;t there.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-6">
      {items.map((item) => (
        <li key={item.id} className="space-y-3">
          <div className="flex justify-end">
            <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2 text-sm text-white">
              {item.question}
            </p>
          </div>

          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
              {!item.found && (
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Not found in the document
                </p>
              )}
              <p className="whitespace-pre-wrap break-words text-slate-800">
                {item.answer}
              </p>

              {item.found && item.evidence.length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-2">
                  <p className="text-xs font-semibold text-slate-500">
                    From the document
                  </p>
                  <ul className="mt-1 space-y-1">
                    {item.evidence.map((quote, index) => (
                      <li
                        key={index}
                        className="break-words border-l-2 border-indigo-200 pl-3 text-xs text-slate-600"
                      >
                        “{quote}”
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {item.found && !item.isVerified && (
                <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                  We couldn&apos;t match this answer to a quote in the document, so
                  please double-check it.
                </p>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}