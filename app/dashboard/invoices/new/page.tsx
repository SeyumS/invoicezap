"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  collection,
  addDoc,
  doc,
  getDoc,
  getDocs,
  getCountFromServer,
  query,
  where,
  updateDoc,
  increment,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { ArrowLeft, Plus, SendHorizontal, Trash2, Zap } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/contexts/ToastContext";
import { getClients } from "@/lib/clients";
import { getNextInvoiceNumber } from "@/lib/invoices";
import type { ClientDoc, Plan } from "@/types";

// ── Schema ────────────────────────────────────────────────────────────────────

const lineItemSchema = z.object({
  description: z.string().min(1, "Required"),
  qty: z.number().min(0),
  rate: z.number().min(0),
});

const schema = z.object({
  clientId: z.string().min(1, "Select a client"),
  number: z.string().min(1, "Required"),
  issueDate: z.string().min(1, "Required"),
  dueDate: z.string().min(1, "Required"),
  lineItems: z.array(lineItemSchema).min(1),
  taxRate: z.number().min(0).max(100),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

const isoToday = () => new Date().toISOString().split("T")[0];
const isoInDays = (n: number) =>
  new Date(Date.now() + n * 864e5).toISOString().split("T")[0];

const parseLocalDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const safeNum = (v: unknown) =>
  typeof v === "number" && !isNaN(v) ? v : 0;

// ── Styles ────────────────────────────────────────────────────────────────────

const metaInput =
  "w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20";

const lineInput =
  "w-full border-0 bg-transparent py-1 text-sm text-zinc-900 placeholder:text-zinc-300 outline-none transition focus:rounded focus:bg-zinc-50 focus:px-1.5 focus:ring-1 focus:ring-teal-400";

// ── Main form (inner — needs useSearchParams so must be inside Suspense) ──────

function InvoiceBuilder() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedClientId = searchParams.get("clientId") ?? "";

  const [clients, setClients]           = useState<ClientDoc[]>([]);
  const [loadingData, setLoadingData]   = useState(true);
  const [userPlan, setUserPlan]         = useState<Plan>("free");
  const [saving, setSaving]             = useState<"draft" | "send" | null>(null);
  const [saveError, setSaveError]       = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      clientId: preselectedClientId,
      number: "",
      issueDate: isoToday(),
      dueDate: isoInDays(30),
      lineItems: [{ description: "", qty: 1, rate: 0 }],
      taxRate: 0,
      notes: "",
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "lineItems" });

  // Live calculations
  const watchedItems = useWatch({ control, name: "lineItems" });
  const watchedTaxRate = useWatch({ control, name: "taxRate" });
  const watchedClientId = useWatch({ control, name: "clientId" });

  const subtotal = (watchedItems ?? []).reduce((sum, item) => {
    return sum + safeNum(item.qty) * safeNum(item.rate);
  }, 0);
  const taxAmount = subtotal * safeNum(watchedTaxRate) / 100;
  const total = subtotal + taxAmount;

  const selectedClient = clients.find((c) => c.id === watchedClientId) ?? null;

  // ── Bootstrap ──────────────────────────────────────────────────────────────

  useEffect(() => {
    if (authLoading) return;
    if (!user) return;

    async function load() {
      const [clientList, nextNumber, userSnap] = await Promise.all([
        getClients(user!.uid),
        getNextInvoiceNumber(user!.uid),
        getDoc(doc(db, "users", user!.uid)),
      ]);
      setClients(clientList);
      setValue("number", nextNumber);
      if (userSnap.exists()) setUserPlan((userSnap.data().plan as Plan) ?? "free");
      setLoadingData(false);
    }

    load();
  }, [user, authLoading, setValue]);

  // ── Save ───────────────────────────────────────────────────────────────────

  async function save(data: FormValues, status: "draft" | "sent") {
    if (!user || !selectedClient) return;
    setSaving(status === "draft" ? "draft" : "send");
    setSaveError(null);

    try {
      // ── Free plan monthly limit check ──────────────────────────────────────
      if (userPlan === "free") {
        const monthStart = new Date();
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);

        const countSnap = await getCountFromServer(
          query(
            collection(db, "users", user.uid, "invoices"),
            where("createdAt", ">=", Timestamp.fromDate(monthStart)),
          ),
        );

        if (countSnap.data().count >= 3) {
          setShowUpgradeModal(true);
          setSaving(null);
          return;
        }
      }
      // ──────────────────────────────────────────────────────────────────────
      const lineItems = data.lineItems.map(({ description, qty, rate }) => ({
        description,
        qty,
        rate,
      }));

      const ref = await addDoc(collection(db, "users", user.uid, "invoices"), {
        clientId: data.clientId,
        clientName: selectedClient.name,
        clientEmail: selectedClient.email,
        clientCompany: selectedClient.company,
        clientAddress: selectedClient.address,
        number: data.number,
        issueDate: Timestamp.fromDate(parseLocalDate(data.issueDate)),
        dueDate: Timestamp.fromDate(parseLocalDate(data.dueDate)),
        lineItems,
        subtotal,
        tax: taxAmount,
        total,
        status,
        notes: data.notes ?? "",
        sentAt: status === "sent" ? serverTimestamp() : null,
        paidAt: null,
        createdAt: serverTimestamp(),
      });

      await Promise.all([
        updateDoc(doc(db, "users", user.uid), { invoiceCount: increment(1) }),
        updateDoc(doc(db, "users", user.uid, "clients", data.clientId), {
          invoiceCount: increment(1),
        }),
      ]);

      toast("Invoice created successfully");
      router.push(`/dashboard/invoices/${ref.id}`);
    } catch {
      setSaveError("Failed to save. Please try again.");
      toast("Failed to save invoice. Please try again.", "error");
    } finally {
      setSaving(null);
    }
  }

  // ── Loading ─────────────────────────────────────────────────────────────────

  if (authLoading || loadingData) {
    return (
      <div className="mx-auto max-w-4xl space-y-3 p-8">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-xl bg-zinc-100" />
        ))}
      </div>
    );
  }

  const busy = saving !== null;

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-zinc-50">

      {/* ── Sticky top bar ── */}
      <div className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/clients"
              className="rounded-md p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
            >
              <ArrowLeft size={18} />
            </Link>
            <span className="text-sm font-semibold text-zinc-900">
              New Invoice
            </span>
          </div>

          <div className="flex items-center gap-2">
            {saveError && (
              <span className="text-xs text-red-500">{saveError}</span>
            )}
            <button
              type="button"
              onClick={handleSubmit((d) => save(d, "draft"))}
              disabled={busy}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50"
            >
              {saving === "draft" ? "Saving…" : "Save draft"}
            </button>
            <button
              type="button"
              onClick={handleSubmit((d) => save(d, "sent"))}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              <SendHorizontal size={14} />
              {saving === "send" ? "Sending…" : "Send invoice"}
            </button>
          </div>
        </div>
      </div>

      {/* ── Invoice document ── */}
      <div className="mx-auto max-w-4xl px-6 py-8">
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_4px_32px_-8px_rgba(0,0,0,0.10)]">

          {/* ── Header: Bill To + Invoice meta ── */}
          <div className="grid grid-cols-1 gap-6 border-b border-zinc-100 px-4 py-6 sm:grid-cols-2 sm:gap-10 sm:px-10 sm:py-8">

            {/* Bill To */}
            <div>
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                Bill To
              </p>
              <select
                {...register("clientId")}
                className={`${metaInput} ${
                  errors.clientId ? "border-red-300 focus:border-red-400 focus:ring-red-400/20" : ""
                }`}
              >
                <option value="">Select a client…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.company}
                  </option>
                ))}
              </select>
              {errors.clientId && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.clientId.message}
                </p>
              )}
              {clients.length === 0 && (
                <p className="mt-2 text-xs text-zinc-400">
                  No clients yet.{" "}
                  <Link
                    href="/dashboard/clients/new"
                    className="text-teal-600 hover:underline"
                  >
                    Add one first
                  </Link>
                </p>
              )}

              {selectedClient && (
                <div className="mt-4 space-y-0.5 text-sm">
                  <p className="font-semibold text-zinc-800">
                    {selectedClient.name}
                  </p>
                  <p className="text-zinc-500">{selectedClient.company}</p>
                  <p className="text-zinc-500">{selectedClient.email}</p>
                  {selectedClient.address && (
                    <p className="whitespace-pre-line pt-1 text-xs text-zinc-400">
                      {selectedClient.address}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Invoice meta */}
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                  Invoice #
                </label>
                <input
                  {...register("number")}
                  className={metaInput}
                  placeholder="INV-001"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                    Issue date
                  </label>
                  <input
                    {...register("issueDate")}
                    type="date"
                    className={metaInput}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                    Due date
                  </label>
                  <input
                    {...register("dueDate")}
                    type="date"
                    className={metaInput}
                  />
                  {errors.dueDate && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors.dueDate.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Line items ── */}
          <div className="overflow-x-auto px-4 pt-6 pb-4 sm:px-10 sm:pt-7">

            {/* Column headers */}
            <div className="min-w-[540px]">
            <div className="mb-1.5 grid grid-cols-[1fr_68px_108px_92px_32px] items-center gap-4 px-1 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
              <span>Description</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Rate</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
            <div className="mb-2 border-t border-zinc-100" />

            {/* Rows */}
            <div className="divide-y divide-zinc-50">
              {fields.map((field, index) => {
                const qty = safeNum(watchedItems?.[index]?.qty);
                const rate = safeNum(watchedItems?.[index]?.rate);
                const lineAmt = qty * rate;

                return (
                  <div
                    key={field.id}
                    className="group grid grid-cols-[1fr_68px_108px_92px_32px] items-center gap-4 px-1 py-2 transition-colors hover:bg-zinc-50/60 rounded-lg"
                  >
                    <input
                      {...register(`lineItems.${index}.description`)}
                      placeholder="Description of work or product"
                      className={lineInput}
                    />
                    <input
                      {...register(`lineItems.${index}.qty`, {
                        valueAsNumber: true,
                      })}
                      type="number"
                      min="0"
                      step="1"
                      placeholder="1"
                      className={`${lineInput} text-right`}
                    />
                    <input
                      {...register(`lineItems.${index}.rate`, {
                        valueAsNumber: true,
                      })}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      className={`${lineInput} text-right`}
                    />
                    <span className="text-right text-sm font-medium text-zinc-700">
                      {fmt(lineAmt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      className="flex items-center justify-center opacity-0 transition group-hover:opacity-100 disabled:pointer-events-none"
                    >
                      <Trash2
                        size={13}
                        className="text-zinc-300 hover:text-red-400 transition-colors"
                      />
                    </button>
                  </div>
                );
              })}
            </div>
            </div>{/* end min-w wrapper */}

            {/* Add row */}
            <button
              type="button"
              onClick={() => append({ description: "", qty: 1, rate: 0 })}
              className="mt-3 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] text-zinc-400 transition hover:bg-zinc-50 hover:text-teal-600"
            >
              <Plus size={13} />
              Add line item
            </button>
          </div>

          {/* ── Totals ── */}
          <div className="border-t border-zinc-100 px-4 py-6 sm:px-10 sm:py-7">
            <div className="ml-auto w-60">

              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Subtotal</span>
                  <span className="font-medium text-zinc-800">
                    {fmt(subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-zinc-500">
                    <span>Tax</span>
                    <div className="flex items-center gap-0.5">
                      <input
                        {...register("taxRate", { valueAsNumber: true })}
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        placeholder="0"
                        className="w-11 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-center text-xs transition focus:border-teal-400 focus:outline-none"
                      />
                      <span className="text-zinc-400">%</span>
                    </div>
                  </div>
                  <span className="font-medium text-zinc-800">
                    {fmt(taxAmount)}
                  </span>
                </div>
              </div>

              <div className="mt-4 border-t border-zinc-200 pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-zinc-900">
                    Total
                  </span>
                  <span className="text-xl font-bold text-zinc-900">
                    {fmt(total)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Notes ── */}
          <div className="border-t border-zinc-100 px-4 pb-8 pt-5 sm:px-10 sm:pb-10 sm:pt-6">
            <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
              Notes{" "}
              <span className="normal-case font-normal text-zinc-300">
                (optional)
              </span>
            </label>
            <textarea
              {...register("notes")}
              rows={3}
              placeholder="Payment terms, bank details, thank-you note…"
              className="w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-600 placeholder:text-zinc-300 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
        </div>
      </div>
      {/* ── Upgrade modal ─────────────────────────────────────────────────── */}
      {showUpgradeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onClick={() => setShowUpgradeModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Icon */}
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50">
              <Zap className="h-6 w-6 text-teal-600" strokeWidth={2.5} />
            </div>

            {/* Copy */}
            <h2 className="text-lg font-bold text-zinc-900">Invoice limit reached</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">
              You&apos;ve created 3 invoices this month — the limit for the Free plan.
              Upgrade to Pro for <strong className="text-zinc-700">unlimited invoices</strong>,
              automated reminders, and Stripe payment tracking.
            </p>

            {/* Features */}
            <ul className="mt-4 space-y-1.5 text-sm text-zinc-600">
              {["Unlimited invoices", "Automated reminders", "Payment tracking"].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-100 text-teal-600 text-[10px] font-bold">✓</span>
                  {f}
                </li>
              ))}
            </ul>

            {/* Actions */}
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowUpgradeModal(false)}
                className="flex-1 rounded-xl border border-zinc-200 py-2.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50"
              >
                Cancel
              </button>
              <Link
                href="/dashboard/upgrade"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700"
              >
                <Zap className="h-3.5 w-3.5" strokeWidth={2.5} />
                Upgrade to Pro
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Page (wraps inner in Suspense for useSearchParams) ───────────────────────

export default function NewInvoicePage() {
  return (
    <Suspense>
      <InvoiceBuilder />
    </Suspense>
  );
}
