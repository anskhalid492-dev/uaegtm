"use client";

import Link from "next/link";
import { DataTable, StatusBadge, type Column } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";

export type ListSummary = { id: string; name: string; kind: "people" | "companies" | "businesses"; shared: boolean; saved: boolean; mine: boolean; items: number; updatedAt: string };
const KIND = { people: "People", companies: "Companies", businesses: "Local businesses" } as const;

/** The lists page table: sortable by name, kind, records and last change. "Saved" lists come first. */
export function ListsTable({ lists }: { lists: ListSummary[] }) {
  const columns: Column<ListSummary>[] = [
    {
      key: "name",
      header: "Name",
      sortValue: (l) => l.name.toLowerCase(),
      render: (l) => (
        <span className="flex flex-wrap items-center gap-2">
          <Link href={`/app/lists/${l.id}`} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            {l.name}
          </Link>
          {l.saved && <StatusBadge tone="info">Saved</StatusBadge>}
        </span>
      ),
    },
    { key: "kind", header: "Holds", sortValue: (l) => KIND[l.kind], render: (l) => KIND[l.kind] },
    { key: "who", header: "Who can see it", render: (l) => (l.shared ? (l.mine ? "Workspace (made by you)" : "Workspace") : "Only you") },
    { key: "items", header: "Records", align: "right", sortValue: (l) => l.items, render: (l) => l.items.toLocaleString("en-US") },
    { key: "updated", header: "Updated (UAE)", sortValue: (l) => l.updatedAt, render: (l) => <span className="text-muted">{formatUaeTime(l.updatedAt)}</span> },
  ];
  return (
    <DataTable
      caption="Lists in this workspace"
      columns={columns}
      rows={lists}
      rowKey={(l) => l.id}
      empty={{ title: "No lists yet", body: "Save a record from its profile, or select results in People, Companies or Local businesses and add them to a list. Or make an empty list with New list." }}
    />
  );
}
