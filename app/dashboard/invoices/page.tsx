"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Plus, Receipt } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getInvoices } from "@/lib/invoices";
import type { InvoiceDoc, InvoiceStatus } from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

const fmtDate = (ts: { toDate(): Date } | null | undefined) =>
  ts ? format(ts.toDate(), "MMM d, yyyy") : "—";

// ── Status badge ──────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft:   "bg-zinc-100 text-zinc-600",
  sent:    "bg-blue-50 text-blue-600",
  paid:    "bg-emerald-50 text-emerald-600",
  overdue: "bg-red-50 text-red-600",
};

function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function InvoicesPage() {
  const { user, loading: authLoading } = useAuth();
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) return;

    getInvoices(user.uid)
      .then(setInvoices)
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-zinc-50 px-4 py-10">
        <div className="mx-auto max-w-5xl">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <div className="h-7 w-24 animate-pulse rounded-lg bg-zinc-200" />
              <div className="mt-2 h-4 w-20 animate-pulse rounded bg-zinc-100" />
            </div>
            <div className="h-9 w-32 animate-pulse rounded-lg bg-zinc-200" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_2px_12px_-2px_rgba(0,0,0,0.06)]">
            <div className="flex gap-6 border-b border-zinc-100 bg-zinc-50 px-5 py-3.5">
              {[80, 0, 64, 96, 56].map((w, i) => (
                <div
                  key={i}
                  className={`h-3 animate-pulse rounded bg-zinc-200 ${i === 1 ? "flex-1" : ""}`}
                  style={i !== 1 ? { width: w } : undefined}
                />
              ))}
            </div>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-6 border-b border-zinc-100 px-5 py-4 last:border-0">
                <div className="h-3.5 w-20 animate-pulse rounded bg-zinc-100 font-mono" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-24 animate-pulse rounded bg-zinc-100/60" />
                </div>
                <div className="h-3.5 w-16 animate-pulse rounded bg-zinc-100" />
                <div className="h-3.5 w-24 animate-pulse rounded bg-zinc-100" />
                <div className="h-5 w-14 animate-pulse rounded-full bg-zinc-100" />
                <div className="h-6 w-10 animate-pulse rounded bg-zinc-100" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-10">
      <div className="mx-auto max-w-5xl">

        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Invoices</h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              {invoices.length === 0
                ? "No invoices yet"
                : `${invoices.length} invoice${invoices.length !== 1 ? "s" : ""}`}
            </p>
          </div>
          <Link
            href="/dashboard/invoices/new"
            className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            New invoice
          </Link>
        </div>

        {/* Empty state */}
        {invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-white py-24 text-center">
            <Receipt className="mb-4 h-10 w-10 text-zinc-300" />
            <p className="text-sm font-medium text-zinc-500">No invoices yet</p>
            <p className="mt-1 text-xs text-zinc-400">Create your first invoice to get paid faster.</p>
            <Link
              href="/dashboard/invoices/new"
              className="mt-5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              Create invoice
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_2px_12px_-2px_rgba(0,0,0,0.06)]">
            <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50">
                  <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    Invoice #
                  </th>
                  <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    Client
                  </th>
                  <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    Amount
                  </th>
                  <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    Due date
                  </th>
                  <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    Status
                  </th>
                  <th className="px-5 py-3.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {invoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className="group transition hover:bg-zinc-50"
                  >
                    <td className="px-5 py-4 font-mono text-xs font-medium text-zinc-700">
                      {inv.number}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-zinc-800">{inv.clientName}</p>
                      {inv.clientCompany && (
                        <p className="text-xs text-zinc-400">{inv.clientCompany}</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold text-zinc-800">
                      {fmt(inv.total)}
                    </td>
                    <td className="px-5 py-4 text-zinc-500">{fmtDate(inv.dueDate)}</td>
                    <td className="px-5 py-4">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/invoices/${inv.id}`}
                        className="rounded-md px-3 py-1.5 text-xs font-medium text-teal-600 transition hover:bg-teal-50"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
