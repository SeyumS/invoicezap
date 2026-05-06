"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Mail,
  Phone,
  MapPin,
  FileText,
} from "lucide-react";
import { format } from "date-fns";
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { getClient } from "@/lib/clients";
import type { ClientDoc, InvoiceDoc, Invoice, InvoiceStatus } from "@/types";

const statusConfig: Record<
  InvoiceStatus,
  { label: string; className: string }
> = {
  draft: { label: "Draft", className: "bg-zinc-100 text-zinc-600" },
  sent: { label: "Sent", className: "bg-blue-100 text-blue-700" },
  paid: { label: "Paid", className: "bg-emerald-100 text-emerald-700" },
  overdue: { label: "Overdue", className: "bg-red-100 text-red-700" },
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

export default function ClientDetailPage({
  params,
}: {
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [client, setClient] = useState<ClientDoc | null>(null);
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }

    async function load() {
      const clientData = await getClient(user!.uid, clientId);
      if (!clientData) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setClient(clientData);

      const q = query(
        collection(db, "users", user!.uid, "invoices"),
        where("clientId", "==", clientId)
      );
      const snap = await getDocs(q);
      const inv = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Invoice) }))
        .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
      setInvoices(inv);
      setLoading(false);
    }

    load();
  }, [user, authLoading, clientId, router]);

  if (authLoading || loading) {
    return (
      <div className="p-8 space-y-4">
        <div className="h-6 w-32 rounded bg-zinc-100 animate-pulse" />
        <div className="h-40 rounded-xl bg-zinc-100 animate-pulse" />
        <div className="h-60 rounded-xl bg-zinc-100 animate-pulse" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="p-8 text-center">
        <p className="text-zinc-500">Client not found.</p>
        <Link
          href="/dashboard/clients"
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft size={16} />
          Back to clients
        </Link>
      </div>
    );
  }

  if (!client) return null;

  return (
    <div className="p-6 sm:p-8 max-w-4xl mx-auto">
      <Link
        href="/dashboard/clients"
        className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 transition-colors mb-8"
      >
        <ArrowLeft size={16} />
        Back to clients
      </Link>

      {/* Client info card */}
      <div className="rounded-xl border border-zinc-200 p-6 mb-8">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900">
              {client.name}
            </h1>
            <p className="text-zinc-500 text-sm mt-0.5">
              Added{" "}
              {client.createdAt
                ? format(client.createdAt.toDate(), "MMM d, yyyy")
                : "—"}
            </p>
          </div>
          <Link
            href={`/dashboard/clients/${clientId}/edit`}
            className="text-sm text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            Edit
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="flex items-start gap-2.5 text-zinc-600">
            <Building2 size={16} className="mt-0.5 shrink-0 text-zinc-400" />
            <span>{client.company}</span>
          </div>
          <div className="flex items-start gap-2.5 text-zinc-600">
            <Mail size={16} className="mt-0.5 shrink-0 text-zinc-400" />
            <a
              href={`mailto:${client.email}`}
              className="hover:text-zinc-900 transition-colors"
            >
              {client.email}
            </a>
          </div>
          <div className="flex items-start gap-2.5 text-zinc-600">
            <Phone size={16} className="mt-0.5 shrink-0 text-zinc-400" />
            <span>{client.phone}</span>
          </div>
          <div className="flex items-start gap-2.5 text-zinc-600">
            <MapPin size={16} className="mt-0.5 shrink-0 text-zinc-400" />
            <span className="whitespace-pre-line">{client.address}</span>
          </div>
        </div>
      </div>

      {/* Invoices */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-zinc-900">
            Invoices
            {invoices.length > 0 && (
              <span className="ml-2 text-zinc-400 font-normal">
                ({invoices.length})
              </span>
            )}
          </h2>
          <Link
            href={`/dashboard/invoices/new?clientId=${clientId}`}
            className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900 transition-colors"
          >
            + New invoice
          </Link>
        </div>

        {invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 py-14 text-center">
            <FileText size={32} className="text-zinc-300 mb-3" />
            <p className="text-zinc-500 text-sm">No invoices for this client</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-zinc-200">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">
                    Invoice #
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500 hidden sm:table-cell">
                    Due date
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">
                    Amount
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">
                    Status
                  </th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {invoices.map((inv) => {
                  const status = statusConfig[inv.status];
                  return (
                    <tr key={inv.id} className="hover:bg-zinc-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-zinc-900">
                        {inv.number}
                      </td>
                      <td className="px-4 py-3 text-zinc-500 hidden sm:table-cell">
                        {inv.dueDate
                          ? format(inv.dueDate.toDate(), "MMM d, yyyy")
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-zinc-900">
                        {formatCurrency(inv.total)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/dashboard/invoices/${inv.id}`}
                          className="text-xs text-zinc-500 hover:text-zinc-900 transition-colors"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
