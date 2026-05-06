"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, startOfMonth } from "date-fns";
import {
  DollarSign,
  CheckCircle,
  AlertTriangle,
  Users,
  Plus,
  FileText,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getInvoices } from "@/lib/invoices";
import { getClients } from "@/lib/clients";
import type { InvoiceDoc, InvoiceStatus } from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

const fmtDate = (ts: { toDate(): Date } | null | undefined) =>
  ts ? format(ts.toDate(), "MMM d, yyyy") : "—";

// ── Status badge ──────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft:   "bg-zinc-100 text-zinc-500",
  sent:    "bg-blue-50 text-blue-600",
  paid:    "bg-emerald-50 text-emerald-600",
  overdue: "bg-red-50 text-red-600",
};

function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${STATUS_STYLES[status]}`}>
      {status}
    </span>
  );
}

// ── Metric card ───────────────────────────────────────────────────────────────

interface MetricCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
}

function MetricCard({ label, value, sub, icon: Icon, iconBg, iconColor }: MetricCardProps) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-white px-5 py-5 shadow-[0_1px_6px_-1px_rgba(0,0,0,0.05)]">
      <div className={`mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
        <Icon className={`h-5 w-5 ${iconColor}`} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-400">{label}</p>
        <p className="mt-0.5 text-2xl font-bold tracking-tight text-zinc-900">{value}</p>
        {sub && <p className="mt-0.5 text-xs text-zinc-400">{sub}</p>}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

interface Metrics {
  outstanding: number;
  paidThisMonth: number;
  overdueCount: number;
  clientCount: number;
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [metrics, setMetrics]         = useState<Metrics | null>(null);
  const [recentInvoices, setRecent]   = useState<InvoiceDoc[]>([]);
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.replace("/auth/login"); return; }

    const uid = user.uid;
    const monthStart = startOfMonth(new Date());

    Promise.all([getInvoices(uid), getClients(uid)]).then(([invoices, clients]) => {
      const outstanding = invoices
        .filter((i) => i.status === "sent")
        .reduce((sum, i) => sum + i.total, 0);

      const paidThisMonth = invoices
        .filter(
          (i) =>
            i.status === "paid" &&
            i.paidAt != null &&
            i.paidAt.toDate() >= monthStart,
        )
        .reduce((sum, i) => sum + i.total, 0);

      const overdueCount = invoices.filter((i) => i.status === "overdue").length;

      setMetrics({
        outstanding,
        paidThisMonth,
        overdueCount,
        clientCount: clients.length,
      });

      setRecent(invoices.slice(0, 5));
    }).finally(() => setLoading(false));
  }, [user, authLoading, router]);

  const firstName = user?.displayName?.split(" ")[0] ?? "there";
  const monthName = format(new Date(), "MMMM");

  if (authLoading || loading) {
    return (
      <div className="p-8 space-y-4">
        <div className="h-7 w-48 rounded-lg bg-zinc-100 animate-pulse" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-zinc-100 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-zinc-100 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="px-8 py-9">
      <div className="mx-auto max-w-5xl space-y-8">

        {/* Greeting */}
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">
            Good to see you, {firstName}
          </h1>
          <p className="mt-0.5 text-sm text-zinc-400">
            Here&apos;s what&apos;s happening with your invoices.
          </p>
        </div>

        {/* Metric cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Total outstanding"
            value={fmt(metrics?.outstanding ?? 0)}
            sub="Sent, awaiting payment"
            icon={DollarSign}
            iconBg="bg-blue-50"
            iconColor="text-blue-500"
          />
          <MetricCard
            label={`Paid in ${monthName}`}
            value={fmt(metrics?.paidThisMonth ?? 0)}
            sub="This calendar month"
            icon={CheckCircle}
            iconBg="bg-emerald-50"
            iconColor="text-emerald-500"
          />
          <MetricCard
            label="Overdue"
            value={String(metrics?.overdueCount ?? 0)}
            sub={metrics?.overdueCount === 1 ? "invoice overdue" : "invoices overdue"}
            icon={AlertTriangle}
            iconBg="bg-red-50"
            iconColor="text-red-500"
          />
          <MetricCard
            label="Total clients"
            value={String(metrics?.clientCount ?? 0)}
            sub="Active client accounts"
            icon={Users}
            iconBg="bg-violet-50"
            iconColor="text-violet-500"
          />
        </div>

        {/* Quick actions */}
        <div className="flex flex-wrap gap-3">
          <Link
            href="/dashboard/invoices/new"
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            New invoice
          </Link>
          <Link
            href="/dashboard/clients/new"
            className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50"
          >
            <Plus className="h-4 w-4" />
            New client
          </Link>
        </div>

        {/* Recent invoices */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-700">Recent invoices</h2>
            <Link
              href="/dashboard/invoices"
              className="flex items-center gap-1 text-xs font-medium text-teal-600 transition hover:text-teal-700"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-white py-16 text-center">
              <FileText className="mb-3 h-8 w-8 text-zinc-200" />
              <p className="text-sm font-medium text-zinc-400">No invoices yet</p>
              <Link
                href="/dashboard/invoices/new"
                className="mt-4 text-xs font-semibold text-teal-600 hover:text-teal-700"
              >
                Create your first invoice →
              </Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_6px_-1px_rgba(0,0,0,0.05)]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50">
                    {["Invoice #", "Client", "Amount", "Due", "Status"].map((h) => (
                      <th
                        key={h}
                        className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-400 first:rounded-tl-2xl last:rounded-tr-2xl"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {recentInvoices.map((inv) => (
                    <tr key={inv.id} className="transition hover:bg-zinc-50">
                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/invoices/${inv.id}`}
                          className="font-mono text-xs font-semibold text-zinc-700 hover:text-teal-600"
                        >
                          {inv.number}
                        </Link>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-zinc-800">{inv.clientName}</p>
                        {inv.clientCompany && (
                          <p className="text-xs text-zinc-400">{inv.clientCompany}</p>
                        )}
                      </td>
                      <td className="px-5 py-4 font-semibold text-zinc-800">
                        {fmt(inv.total)}
                      </td>
                      <td className="px-5 py-4 text-zinc-400">{fmtDate(inv.dueDate)}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={inv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
