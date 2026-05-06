"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Users, Mail, Building2, FileText } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getClients, deleteClient } from "@/lib/clients";
import type { ClientDoc } from "@/types";

export default function ClientsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [clients, setClients] = useState<ClientDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    getClients(user.uid)
      .then(setClients)
      .finally(() => setLoading(false));
  }, [user, authLoading, router]);

  async function handleDelete(clientId: string, name: string) {
    if (!user) return;
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    await deleteClient(user.uid, clientId);
    setClients((prev) => prev.filter((c) => c.id !== clientId));
  }

  if (authLoading || loading) {
    return (
      <div className="p-8 space-y-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-14 rounded-lg bg-zinc-100 animate-pulse" />
        ))}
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
          <table className="w-full text-sm">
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
                        className="text-xs text-red-400 hover:text-red-600 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
