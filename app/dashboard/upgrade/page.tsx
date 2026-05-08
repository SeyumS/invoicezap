"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, LoaderCircle, Zap } from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { Plan } from "@/types";

// ── Feature lists ─────────────────────────────────────────────────────────────

const FREE_FEATURES = [
  "3 invoices per month",
  "PDF generation & downloads",
  "Client management",
  "Manual payment reminders",
  "Basic dashboard",
];

const PRO_FEATURES = [
  "Unlimited invoices",
  "Automated reminders (7, 14, 30 day)",
  "Stripe payment links & tracking",
  "0.5% platform fee waived",
  "Priority email support",
  "Everything in Free",
];

// ── Component ─────────────────────────────────────────────────────────────────

export default function UpgradePage() {
  const { user, loading: authLoading } = useAuth();

  const [plan, setPlan]         = useState<Plan>("free");
  const [loading, setLoading]   = useState(true);
  const [upgrading, setUpgrading] = useState(false);
  const [error, setError]       = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) return;

    const unsub = onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        if (snap.exists()) setPlan((snap.data().plan as Plan) ?? "free");
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [user, authLoading]);

  async function handleUpgrade() {
    if (!user || upgrading) return;
    setError(null);
    setUpgrading(true);
    try {
      const token = await user.getIdToken();
      const res   = await fetch("/api/stripe/checkout", {
        method:  "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json() as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setUpgrading(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-14">
      <div className="mx-auto max-w-4xl">

        {/* Header */}
        <div className="mb-12 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Simple, transparent pricing
          </h1>
          <p className="mt-3 text-base text-zinc-500">
            Start free. Upgrade when you&apos;re ready to grow.
          </p>
        </div>

        {/* Cards */}
        <div className="grid gap-6 sm:grid-cols-2 sm:items-start">

          {/* ── Free card ─────────────────────────────────────────────────── */}
          <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-8 shadow-[0_1px_6px_-1px_rgba(0,0,0,0.05)]">
            <div className="mb-6">
              <p className="text-sm font-semibold uppercase tracking-widest text-zinc-400">
                Free
              </p>
              <div className="mt-3 flex items-end gap-1">
                <span className="text-4xl font-extrabold text-zinc-900">$0</span>
                <span className="mb-1 text-sm text-zinc-400">/month</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">No credit card required</p>
            </div>

            <ul className="mb-8 flex-1 space-y-3">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-zinc-600">
                  <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-zinc-400" />
                  {f}
                </li>
              ))}
            </ul>

            {plan === "free" ? (
              <div className="flex items-center justify-center rounded-xl border border-zinc-200 py-3 text-sm font-semibold text-zinc-400">
                Current plan
              </div>
            ) : (
              <Link
                href="/dashboard"
                className="flex items-center justify-center rounded-xl border border-zinc-200 py-3 text-sm font-semibold text-zinc-600 transition hover:bg-zinc-50"
              >
                Go to dashboard
              </Link>
            )}
          </div>

          {/* ── Pro card ──────────────────────────────────────────────────── */}
          <div className="relative flex flex-col rounded-2xl border-2 border-teal-500 bg-white p-8 shadow-[0_4px_24px_-4px_rgba(29,158,117,0.18)]">
            {/* Most popular badge */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-white shadow-sm">
                <Zap className="h-3 w-3" strokeWidth={2.5} />
                Most popular
              </span>
            </div>

            <div className="mb-6">
              <p className="text-sm font-semibold uppercase tracking-widest text-teal-600">
                Pro
              </p>
              <div className="mt-3 flex items-end gap-1">
                <span className="text-4xl font-extrabold text-zinc-900">$12</span>
                <span className="mb-1 text-sm text-zinc-400">/month</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">Billed monthly, cancel anytime</p>
            </div>

            <ul className="mb-8 flex-1 space-y-3">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-zinc-700">
                  <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-teal-500" />
                  {f}
                </li>
              ))}
            </ul>

            {error && (
              <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-center text-xs text-red-600">
                {error}
              </p>
            )}

            {plan === "pro" ? (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-teal-50 py-3 text-sm font-semibold text-teal-700">
                <Check className="h-4 w-4" />
                Current plan
              </div>
            ) : (
              <button
                onClick={handleUpgrade}
                disabled={upgrading}
                className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
              >
                {upgrading
                  ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Redirecting…</>
                  : <><Zap className="h-4 w-4" strokeWidth={2.5} /> Upgrade to Pro</>
                }
              </button>
            )}
          </div>
        </div>

        {/* Footer note */}
        <p className="mt-10 text-center text-xs text-zinc-400">
          Payments are processed securely by Stripe. You can cancel anytime from your billing portal.
        </p>
      </div>
    </div>
  );
}
