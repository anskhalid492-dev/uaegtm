// The cost of an unlock or export, as the server quoted it, shown before anything is charged.
// Nothing here is calculated in the browser: every number comes from the server's quote, and the
// server checks the quote again when the customer confirms.
import { DescriptionList, Notice } from "@/components/ui";

export type QuoteLine = { action: string; name: string; fields: number; unitCredits: number; credits: number; isTest: boolean };
export type CreditQuoteData = { fieldsAlreadyUnlocked: number; newFields: number; lines: QuoteLine[]; total: number; balance: number; balanceAfter: number; enough: boolean; token: string };

const n = (x: number) => x.toLocaleString("en-US");
const credits = (x: number) => `${n(x)} ${x === 1 ? "credit" : "credits"}`;

export function CreditQuote({ quote: q, records, note }: { quote: CreditQuoteData; /** What is included, e.g. [["Selected", 12], ["Not available (left out, never charged)", 1]] — zero rows other than the first are left out. */ records: [string, number][]; note?: React.ReactNode }) {
  const counts: [string, number][] = [...records.filter(([, v], i) => i === 0 || v > 0), ["Already unlocked (free)", q.fieldsAlreadyUnlocked], ["New details to unlock", q.newFields]];
  return (
    <div className="space-y-4 text-sm">
      <DescriptionList columns={2} items={counts.map(([term, v]) => ({ term, value: <span className="tabular-nums">{n(v)}</span> }))} />
      {q.lines.length > 0 && (
        <table className="w-full">
          <caption className="sr-only">Cost by item</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Details × credits each</th>
              <th scope="col">Credits</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {q.lines.map((l) => (
              <tr key={l.action}>
                <td className="py-1.5">{l.name}</td>
                <td className="py-1.5 text-end tabular-nums text-muted">
                  {n(l.fields)} × {n(l.unitCredits)}
                </td>
                <td className="py-1.5 text-end tabular-nums">{n(l.credits)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-t border-line pt-3">
        <dt className="font-semibold">Total</dt>
        <dd className="text-end font-semibold tabular-nums">{credits(q.total)}</dd>
        <dt className="text-muted">Workspace balance</dt>
        <dd className="text-end tabular-nums">{n(q.balance)}</dd>
        <dt className="text-muted">Balance after</dt>
        <dd className="text-end tabular-nums">{n(q.balanceAfter)}</dd>
      </dl>
      {q.lines.some((l) => l.isTest) && <p className="text-xs text-muted">Test prices: not commercial prices.</p>}
      {!q.enough && <Notice tone="warn">Not enough credits for this.</Notice>}
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}
