"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import {
  CreditCard,
  LoaderCircle,
  LogOut,
  Shield,
  User,
  Zap,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { signOut } from "@/lib/auth";
import type { Plan } from "@/types";

// ── Plan badge ────────────────────────────────────────────────────────────────

function PlanBadge({ plan }: { plan: Plan }) {
  if (plan === "pro") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">
        <Zap className="h-3 w-3" strokeWidth={2.5} />
        Pro
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
      Free
    </span>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_6px_-1px_rgba(0,0,0,0.05)]">
      <div className="border-b border-zinc-100 px-6 py-5">
        <h2 className="text-sm font-semibold text-zinc-800">{title}</h2>
        {description && (
          <p className="mt-0.5 text-xs text-zinc-400">{description}</p>
        )}
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  );
}

// ── Row inside a section ──────────────────────────────────────────────────────

function Row({
  label,
  value,
  action,
}: {
  label: string;
  value: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 [&+&]:border-t [&+&]:border-zinc-50">
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-400">{label}</p>
        <div className="mt-0.5 text-sm font-medium text-zinc-800">{value}</div>
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [plan, setPlan]               = useState<Plan>("free");
  const [name, setName]               = useState("");
  const [email, setEmail]             = useState("");
  const [hasCustomer, setHasCustomer] = useState(false);
  const [loading, setLoading]         = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [signingOut, setSigningOut]   = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) return;

    getDoc(doc(db, "users", user.uid)).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setPlan((d.plan as Plan) ?? "free");
        setName(d.name ?? "");
        setEmail(d.email ?? "");
        setHasCustomer(!!d.stripeCustomerId);
      }
    }).finally(() => setLoading(false));
  }, [user, authLoading, router]);

  // ── Billing portal ─────────────────────────────────────────────────────────

  async function handleManageSubscription() {
    if (!user || portalLoading) return;
    setPortalError(null);
    setPortalLoading(true);
    try {
      const token = await user.getIdToken();
      const res   = await fetch("/api/stripe/portal", {
        method:  "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json() as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setPortalError(data.error ?? "Could not open billing portal.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setPortalError("Network error. Please try again.");
    } finally {
      setPortalLoading(false);
    }
  }

  // ── Sign out ───────────────────────────────────────────────────────────────

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      router.push("/auth/login");
    } finally {
      setSigningOut(false);
    }
  }

  // ── Loading skeleton ───────────────────────────────────────────────────────

  if (authLoading || loading) {
    return (
      <div className="px-8 py-10 space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-zinc-100" />
        ))}
      </div>
    );
  }

  return (
    <div className="px-8 py-10">
      <div className="mx-auto max-w-2xl space-y-6">

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-zinc-900">Settings</h1>
          <p className="mt-0.5 text-sm text-zinc-400">
            Manage your account and billing.
          </p>
        </div>

        {/* ── Account ───────────────────────────────────────────────────────── */}
        <Section
          title="Account"
          description="Your profile information from sign-up."
        >
          <div className="flex items-center gap-4 pb-4 mb-4 border-b border-zinc-50">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
              {name
                ? name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase()
                : <User className="h-5 w-5" />
              }
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-zinc-900 truncate">{name || "—"}</p>
              <p className="text-sm text-zinc-400 truncate">{email || "—"}</p>
            </div>
            <PlanBadge plan={plan} />
          </div>

          <Row label="Name"  value={name || "—"} />
          <Row label="Email" value={email || "—"} />
          <Row
            label="Member since"
            value={user?.metadata.creationTime
              ? new Date(user.metadata.creationTime).toLocaleDateString("en-US", {
                  month: "long", day: "numeric", year: "numeric",
                })
              : "—"
            }
          />
        </Section>

        {/* ── Subscription ──────────────────────────────────────────────────── */}
        <Section
          title="Subscription"
          description="Your current plan and billing details."
        >
          <Row
            label="Current plan"
            value={
              <span className="flex items-center gap-2">
                <PlanBadge plan={plan} />
                <span className="text-xs text-zinc-400">
                  {plan === "pro" ? "$12 / month" : "Free — 3 invoices/mo"}
                </span>
              </span>
            }
            action={
              plan === "pro" ? (
                <div className="flex flex-col items-end gap-1">
                  <button
                    onClick={handleManageSubscription}
                    disabled={portalLoading}
                    className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50"
                  >
                    {portalLoading
                      ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      : <CreditCard className="h-3.5 w-3.5" />
                    }
                    {portalLoading ? "Opening…" : "Manage subscription"}
                  </button>
                  {portalError && (
                    <p className="text-xs text-red-500">{portalError}</p>
                  )}
                </div>
              ) : (
                <Link
                  href="/dashboard/upgrade"
                  className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
                >
                  <Zap className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Upgrade to Pro
                </Link>
              )
            }
          />

          {plan === "free" && (
            <div className="mt-4 rounded-xl bg-teal-50 px-4 py-3.5 border border-teal-100">
              <p className="text-xs font-semibold text-teal-800 mb-1">
                Unlock everything with Pro
              </p>
              <p className="text-xs text-teal-700 leading-relaxed">
                Unlimited invoices, automated reminders, Stripe payment tracking,
                and 0.5% platform fee waived — for $12/month.
              </p>
            </div>
          )}

          {plan === "pro" && !hasCustomer && (
            <p className="mt-3 text-xs text-zinc-400">
              No billing account linked yet — it will appear here after your first successful payment.
            </p>
          )}
        </Section>

        {/* ── Security & session ─────────────────────────────────────────────── */}
        <Section
          title="Session"
          description="Sign out of your account on this device."
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-sm text-zinc-500">
              <Shield className="h-4 w-4 text-zinc-300" />
              Signed in as <span className="font-medium text-zinc-700">{email}</span>
            </div>
            <button
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-50"
            >
              {signingOut
                ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                : <LogOut className="h-3.5 w-3.5" />
              }
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </Section>

      </div>
    </div>
  );
}
