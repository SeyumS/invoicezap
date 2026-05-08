"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Users, Mail, Building2, FileText } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getClients, deleteClient } from "@/lib/clients";
import { useToast } from "@/contexts/ToastContext";
import type { ClientDoc } from "@/types";

export default function ClientsPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [clients, setClients]       = useState<ClientDoc[]>([]);
  const [loading, setLoading]       = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) return;
    getClients(user.uid)
      .then(setClients)
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  async function handleDelete(clientId: string, name: string) {
    if (!user || deletingId) return;
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    setDeletingId(clientId);
    try {
      await deleteClient(user.uid, clientId);
      setClients((prev) => prev.filter((c) => c.id !== clientId));
      toast(`${name} deleted`);
    } catch {
      toast("Failed to delete client. Please try again.", "error");
    } finally {
      setDeletingId(null);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="p-6 sm:p-8 max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="h-7 w-24 animate-pulse rounded-lg bg-zinc-200" />
            <div className="mt-2 h-4 w-16 animate-pulse rounded bg-zinc-100" />
          </div>
          <div className="h-9 w-28 animate-pulse rounded-lg bg-zinc-200" />
        </div>
        <div className="overflow-hidden rounded-xl border border-zinc-200">
          <div className="flex gap-4 border-b border-zinc-200 bg-zinc-50 px-4 py-3">
            {[112, 128, 160, 48].map((w, i) => (
              <div key={i} className="h-3 animate-pulse rounded bg-zinc-200" style={{ width: w }} />
            ))}
          </div>
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-zinc-100 px-4 py-3.5 last:border-0">
              <div className="h-4 w-28 animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-32 animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-40 animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-8 animate-pulse rounded bg-zinc-100" />
              <div className="ml-auto flex gap-3">
                <div className="h-4 w-8 animate-pulse rounded bg-zinc-100" />
                <div className="h-4 w-12 animate-pulse rounded bg-zinc-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Clients</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {clients.length} {clients.length === 1 ? "client" : "clients"}
          </p>
        </div>
        <Link
          href="/dashboard/clients/new"
          className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
        >
          <Plus size={16} />
          New client
        </Link>
      </div>

      {clients.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 py-20 text-center">
          <Users size={40} className="text-zinc-300 mb-4" />
          <p className="text-zinc-600 font-medium">No clients yet</p>
          <p className="text-zinc-400 text-sm mt-1 mb-6">
            Add your first client to get started
          </p>
          <Link
            href="/dashboard/clients/new"
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
          >
            <Plus size={16} />
            New client
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-200">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-zinc-500">
                  Name
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-500 hidden sm:table-cell">
                  Company
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-500 hidden md:table-cell">
                  Email
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-500">
                  Invoices
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {clients.map((client) => (
                <tr
                  key={client.id}
                  className="hover:bg-zinc-50 transition-colors"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/dashboard/clients/${client.id}`}
                      className="font-medium text-zinc-900 hover:text-zinc-600"
                    >
                      {client.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-zinc-500 hidden sm:table-cell">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 size={14} className="shrink-0" />
                      {client.company}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-zinc-500 hidden md:table-cell">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={14} className="shrink-0" />
                      {client.email}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-zinc-500">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText size={14} className="shrink-0" />
                      {client.invoiceCount}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/dashboard/clients/${client.id}`}
                        className="text-xs text-zinc-500 hover:text-zinc-900 transition-colors"
                      >
                        View
                      </Link>
                      <button
                        onClick={() => handleDelete(client.id, client.name)}
                        disabled={deletingId === client.id}
                        className="text-xs text-red-400 transition-colors hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {deletingId === client.id ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}
