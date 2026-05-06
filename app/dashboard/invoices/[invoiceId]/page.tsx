"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowLeft,
  Download,
  Edit,
  CheckCircle,
  LoaderCircle,
  SendHorizontal,
} from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { getInvoice, updateInvoiceStatus } from "@/lib/invoices";
import { downloadInvoicePDF } from "@/lib/generateInvoicePDF";
import type { InvoiceDoc, InvoiceStatus } from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

const fmtTs = (ts: { toDate(): Date } | null | undefined): string =>
  ts ? format(ts.toDate(), "MMMM d, yyyy") : "—";

// ── Status badge ──────────────────────────────────────────────────────────────

type StatusStyle = { pill: string; dot: string };

const STATUS_STYLES: Record<InvoiceStatus, StatusStyle> = {
  draft:   { pill: "bg-zinc-100 text-zinc-600",     dot: "bg-zinc-400" },
  sent:    { pill: "bg-blue-50 text-blue-600",      dot: "bg-blue-500" },
  paid:    { pill: "bg-emerald-50 text-emerald-600", dot: "bg-emerald-500" },
  overdue: { pill: "bg-red-50 text-red-600",        dot: "bg-red-500" },
};

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${s.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const { invoiceId } = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [invoice, setInvoice]       = useState<InvoiceDoc | null>(null);
  const [userName, setUserName]     = useState("");
  const [userEmail, setUserEmail]   = useState("");
  const [loading, setLoading]       = useState(true);
  const [markingPaid, setMarkingPaid] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.replace("/auth/login"); return; }

    const uid = user.uid;

    Promise.all([
      getInvoice(uid, invoiceId),
      getDoc(doc(db, "users", uid)),
    ]).then(([inv, userSnap]) => {
      if (!inv) { router.replace("/dashboard/invoices"); return; }
      setInvoice(inv);
      if (userSnap.exists()) {
        const d = userSnap.data();
        setUserName(d.name ?? "");
        setUserEmail(d.email ?? "");
      }
    }).finally(() => setLoading(false));
  }, [user, authLoading, invoiceId, router]);

  async function handleMarkPaid() {
    if (!invoice || !user) return;
    setMarkingPaid(true);
    try {
      await updateInvoiceStatus(user.uid, invoice.id, "paid");
      setInvoice((prev) => prev ? { ...prev, status: "paid" } : prev);
    } finally {
      setMarkingPaid(false);
    }
  }

  function handleDownload() {
    if (!invoice) return;
    downloadInvoicePDF(invoice, { name: userName, email: userEmail || undefined });
  }

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  if (!invoice) return null;

  const issueDate = fmtTs(invoice.issueDate ?? invoice.createdAt);
  const dueDate   = fmtTs(invoice.dueDate);
  const canMarkPaid = invoice.status === "sent" || invoice.status === "overdue";

  return (
    <div className="min-h-screen bg-zinc-50">

      {/* ── Sticky top bar ─────────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <Link
            href="/dashboard/invoices"
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          <div className="flex flex-1 items-center gap-3">
            <span className="font-mono text-sm font-semibold text-zinc-800">
              {invoice.number}
            </span>
            <StatusBadge status={invoice.status} />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/dashboard/invoices/${invoice.id}/edit`}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50"
            >
              <Edit className="h-3.5 w-3.5" />
              Edit
            </Link>

            <button
              disabled
              title="Coming soon"
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-400 disabled:cursor-not-allowed"
            >
              <SendHorizontal className="h-3.5 w-3.5" />
              Send
            </button>

            {canMarkPaid && (
              <button
                onClick={handleMarkPaid}
                disabled={markingPaid}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
              >
                {markingPaid
                  ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  : <CheckCircle className="h-3.5 w-3.5" />
                }
                Mark as paid
              </button>
            )}

            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── Invoice document ───────────────────────────────────────────────────── */}
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_2px_24px_-4px_rgba(0,0,0,0.08)]">

          {/* Inner document padding */}
          <div className="px-10 py-10">

            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[15px] font-bold text-zinc-800">
                  {userName || "Your Business"}
                </p>
                {userEmail && (
                  <p className="mt-0.5 text-xs text-zinc-400">{userEmail}</p>
                )}
              </div>
              <span className="text-3xl font-bold tracking-tight text-teal-600">
                INVOICE
              </span>
            </div>

            {/* Teal rule */}
            <div className="my-5 h-[2px] rounded-full bg-teal-500" />

            {/* Two-column meta */}
            <div className="grid grid-cols-2 gap-8">
              {/* Bill to */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-teal-600">
                  Bill to
                </p>
                <p className="font-semibold text-zinc-800">{invoice.clientName}</p>
                {invoice.clientCompany && (
                  <p className="mt-0.5 text-sm text-zinc-500">{invoice.clientCompany}</p>
                )}
                <p className="mt-0.5 text-sm text-zinc-500">{invoice.clientEmail}</p>
                {invoice.clientAddress && (
                  <p className="mt-1 whitespace-pre-line text-sm text-zinc-400">
                    {invoice.clientAddress}
                  </p>
                )}
              </div>

              {/* Invoice details */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-teal-600">
                  Invoice details
                </p>
                <dl className="space-y-1.5 text-sm">
                  {[
                    { label: "No.",    value: invoice.number },
                    { label: "Issued", value: issueDate },
                    { label: "Due",    value: dueDate },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between">
                      <dt className="text-zinc-400">{label}</dt>
                      <dd className="font-semibold text-zinc-800">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* Line items table */}
            <div className="mt-9 overflow-hidden rounded-xl border border-zinc-100">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-teal-600 text-white">
                    <th className="px-4 py-3 text-left text-xs font-semibold">Description</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold">Qty</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold">Rate</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {invoice.lineItems.map((item, i) => (
                    <tr
                      key={i}
                      className={i % 2 === 1 ? "bg-zinc-50" : "bg-white"}
                    >
                      <td className="px-4 py-3 text-zinc-700">{item.description}</td>
                      <td className="px-4 py-3 text-right text-zinc-500">{item.qty}</td>
                      <td className="px-4 py-3 text-right text-zinc-500">{fmt(item.rate)}</td>
                      <td className="px-4 py-3 text-right font-medium text-zinc-800">
                        {fmt(item.qty * item.rate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="mt-6 flex justify-end">
              <div className="w-56 space-y-2 text-sm">
                <div className="flex justify-between text-zinc-500">
                  <span>Subtotal</span>
                  <span className="font-medium text-zinc-700">{fmt(invoice.subtotal)}</span>
                </div>
                {invoice.tax > 0 && (
                  <div className="flex justify-between text-zinc-500">
                    <span>Tax</span>
                    <span className="font-medium text-zinc-700">{fmt(invoice.tax)}</span>
                  </div>
                )}
                <div className="my-2 border-t border-zinc-200" />
                <div className="flex justify-between">
                  <span className="font-bold text-zinc-800">Total</span>
                  <span className="text-base font-bold text-teal-600">{fmt(invoice.total)}</span>
                </div>
              </div>
            </div>

            {/* Notes */}
            {invoice.notes && (
              <div className="mt-10">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-teal-600">
                  Notes
                </p>
                <p className="whitespace-pre-line text-sm text-zinc-500">{invoice.notes}</p>
              </div>
            )}

            {/* Footer */}
            <div className="mt-12 border-t border-zinc-100 pt-4 text-center text-xs text-zinc-400">
              Payment due by {dueDate}. Thank you for your business.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
