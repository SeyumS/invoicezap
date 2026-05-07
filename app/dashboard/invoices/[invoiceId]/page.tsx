"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle,
  Clock,
  Download,
  Edit,
  LoaderCircle,
  SendHorizontal,
  X,
} from "lucide-react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { getInvoice, updateInvoiceStatus } from "@/lib/invoices";
import { downloadInvoicePDF } from "@/lib/generateInvoicePDF";
import type { InvoiceDoc, InvoiceStatus, ReminderDoc, ReminderType } from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

const fmtTs = (ts: { toDate(): Date } | null | undefined): string =>
  ts ? format(ts.toDate(), "MMMM d, yyyy") : "—";

// ── Status badge ──────────────────────────────────────────────────────────────

type StatusStyle = { pill: string; dot: string };

const STATUS_STYLES: Record<InvoiceStatus, StatusStyle> = {
  draft:   { pill: "bg-zinc-100 text-zinc-600",      dot: "bg-zinc-400"    },
  sent:    { pill: "bg-blue-50 text-blue-600",       dot: "bg-blue-500"    },
  paid:    { pill: "bg-emerald-50 text-emerald-600", dot: "bg-emerald-500" },
  overdue: { pill: "bg-red-50 text-red-600",         dot: "bg-red-500"     },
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

// ── Reminder helpers ──────────────────────────────────────────────────────────

const REMINDER_LABELS: Record<ReminderType, string> = {
  "7day":  "7-day reminder",
  "14day": "14-day reminder",
  "30day": "30-day reminder",
};

const REMINDER_ORDER: ReminderType[] = ["7day", "14day", "30day"];

// ── Toast ─────────────────────────────────────────────────────────────────────

interface ToastState {
  message: string;
  type: "success" | "error";
  id: number;
}

function Toast({ toast, onDismiss }: { toast: ToastState; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4500);
    return () => clearTimeout(t);
  }, [toast.id, onDismiss]);

  const isSuccess = toast.type === "success";
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 shadow-lg transition-all ${
        isSuccess
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {isSuccess
        ? <CheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
        : <X className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-500" />
      }
      <p className="text-sm font-medium leading-snug">{toast.message}</p>
      <button
        onClick={onDismiss}
        className="ml-1 flex-shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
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

  const [invoice, setInvoice]               = useState<InvoiceDoc | null>(null);
  const [userName, setUserName]             = useState("");
  const [userEmail, setUserEmail]           = useState("");
  const [loading, setLoading]               = useState(true);
  const [markingPaid, setMarkingPaid]       = useState(false);
  const [sending, setSending]               = useState(false);
  const [reminders, setReminders]           = useState<ReminderDoc[]>([]);
  const [loadingReminders, setLoadingReminders] = useState(true);
  const [sendingReminder, setSendingReminder]   = useState(false);
  const [toast, setToast]                   = useState<ToastState | null>(null);
  const toastId                              = useRef(0);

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

    getDocs(
      query(
        collection(db, "users", uid, "reminders"),
        where("invoiceId", "==", invoiceId),
      ),
    ).then((snap) => {
      const docs: ReminderDoc[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as import("@/types").Reminder) }));
      docs.sort(
        (a, b) =>
          REMINDER_ORDER.indexOf(a.type) - REMINDER_ORDER.indexOf(b.type),
      );
      setReminders(docs);
    }).finally(() => setLoadingReminders(false));
  }, [user, authLoading, invoiceId, router]);

  function showToast(message: string, type: "success" | "error") {
    toastId.current += 1;
    setToast({ message, type, id: toastId.current });
  }

  // ── Send invoice ────────────────────────────────────────────────────────────

  async function handleSend() {
    if (!invoice || !user || sending) return;
    setSending(true);
    try {
      const token = await user.getIdToken();
      const res   = await fetch("/api/invoices/send", {
        method: "POST",
        headers: {
          "Content-Type":  "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({ invoiceId: invoice.id }),
      });

      const data = await res.json() as { success?: boolean; message?: string; error?: string };

      if (!res.ok || !data.success) {
        showToast(data.error ?? "Something went wrong. Please try again.", "error");
        return;
      }

      setInvoice((prev) => prev ? { ...prev, status: "sent" } : prev);
      showToast(data.message ?? `Invoice sent to ${invoice.clientEmail}`, "success");
    } catch {
      showToast("Network error. Please check your connection and try again.", "error");
    } finally {
      setSending(false);
    }
  }

  // ── Send reminder now ────────────────────────────────────────────────────────

  async function handleSendReminder() {
    if (!invoice || !user || sendingReminder) return;
    setSendingReminder(true);
    try {
      const token = await user.getIdToken();
      const res   = await fetch("/api/invoices/remind", {
        method: "POST",
        headers: {
          "Content-Type":  "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({ invoiceId: invoice.id }),
      });
      const data = await res.json() as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !data.success) {
        showToast(data.error ?? "Failed to send reminder.", "error");
        return;
      }
      showToast(data.message ?? "Reminder sent.", "success");
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setSendingReminder(false);
    }
  }

  // ── Mark as paid ────────────────────────────────────────────────────────────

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

  // ── Render guards ───────────────────────────────────────────────────────────

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  if (!invoice) return null;

  const issueDate   = fmtTs(invoice.issueDate ?? invoice.createdAt);
  const dueDate     = fmtTs(invoice.dueDate);
  const alreadySent = invoice.status === "sent" || invoice.status === "paid";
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

            {/* Send / Resend button */}
            <button
              onClick={handleSend}
              disabled={sending || alreadySent}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 enabled:hover:bg-zinc-50 enabled:text-zinc-600 disabled:text-zinc-400"
            >
              {sending
                ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                : <SendHorizontal className="h-3.5 w-3.5" />
              }
              {sending ? "Sending…" : alreadySent ? "Resend" : "Send"}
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

            {/* Line items */}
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
                    <tr key={i} className={i % 2 === 1 ? "bg-zinc-50" : "bg-white"}>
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

      {/* ── Reminder schedule ─────────────────────────────────────────────────── */}
      <div className="mt-5 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_6px_-1px_rgba(0,0,0,0.05)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-800">Reminder schedule</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Automated overdue reminders sent to {invoice.clientEmail}
            </p>
          </div>
          <button
            onClick={handleSendReminder}
            disabled={sendingReminder || invoice.status === "paid"}
            title={invoice.status === "paid" ? "Invoice is already paid" : "Send a reminder email now"}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {sendingReminder
              ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              : <Bell className="h-3.5 w-3.5" />
            }
            {sendingReminder ? "Sending…" : "Send reminder now"}
          </button>
        </div>

        {/* Timeline */}
        <div className="px-6 py-5">
          {loadingReminders ? (
            <div className="space-y-5">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="h-7 w-7 animate-pulse rounded-full bg-zinc-100" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-32 animate-pulse rounded bg-zinc-100" />
                    <div className="h-2.5 w-24 animate-pulse rounded bg-zinc-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : reminders.length === 0 ? (
            <p className="text-sm text-zinc-400">
              No reminders scheduled. Reminders are created automatically when you send an invoice.
            </p>
          ) : (
            <ol className="relative ml-3 space-y-0 border-l border-zinc-200">
              {reminders.map((reminder, i) => {
                const isSent    = reminder.sent;
                const isLast    = i === reminders.length - 1;
                const schedDate = reminder.scheduledFor
                  ? format(reminder.scheduledFor.toDate(), "MMM d, yyyy")
                  : "—";
                const sentDate = reminder.sentAt
                  ? format(reminder.sentAt.toDate(), "MMM d, yyyy 'at' h:mm a")
                  : null;

                return (
                  <li key={reminder.id} className={`ml-5 ${isLast ? "" : "pb-7"}`}>
                    {/* Timeline dot */}
                    <span
                      className={`absolute -left-3.5 flex h-7 w-7 items-center justify-center rounded-full border-2 ${
                        isSent
                          ? "border-emerald-500 bg-emerald-500"
                          : "border-zinc-300 bg-white"
                      }`}
                    >
                      {isSent
                        ? <Check className="h-3.5 w-3.5 text-white" strokeWidth={2.5} />
                        : <Clock className="h-3.5 w-3.5 text-zinc-400" />
                      }
                    </span>

                    {/* Content */}
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-zinc-800">
                          {REMINDER_LABELS[reminder.type]}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          Scheduled for {schedDate}
                        </p>
                        {sentDate && (
                          <p className="mt-0.5 text-xs text-emerald-600">
                            Sent {sentDate}
                          </p>
                        )}
                      </div>
                      <span
                        className={`mt-0.5 inline-flex flex-shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isSent
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-zinc-100 text-zinc-500"
                        }`}
                      >
                        {isSent ? (
                          <><CheckCircle className="h-3 w-3" /> Sent</>
                        ) : (
                          <><Clock className="h-3 w-3" /> Pending</>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>

      {/* ── Toast ──────────────────────────────────────────────────────────────── */}
      <div className="fixed bottom-6 right-6 z-50 w-80">
        {toast && (
          <Toast toast={toast} onDismiss={() => setToast(null)} />
        )}
      </div>
    </div>
  );
}
