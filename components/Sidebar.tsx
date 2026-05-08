"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Users,
  Settings,
  Zap,
  LogOut,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { signOut } from "@/lib/auth";

// ── Nav items ─────────────────────────────────────────────────────────────────

const NAV = [
  { href: "/dashboard",          label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/invoices", label: "Invoices",  icon: FileText },
  { href: "/dashboard/clients",  label: "Clients",   icon: Users },
  { href: "/dashboard/settings", label: "Settings",  icon: Settings },
] as const;

// ── Component ─────────────────────────────────────────────────────────────────

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router   = useRouter();
  const { user } = useAuth();
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(
      doc(db, "users", user.uid),
      (snap) => { if (snap.exists()) setIsPro(snap.data().plan === "pro"); },
      () => {},
    );
    return unsub;
  }, [user]);

  async function handleSignOut() {
    await signOut();
    router.push("/auth/login");
  }

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === "/dashboard"
      : pathname.startsWith(href);

  const initials = (name?: string | null) => {
    if (!name) return "?";
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : parts[0][0].toUpperCase();
  };

  return (
    <aside
      className={`
        fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-zinc-100 bg-white
        transition-transform duration-300 ease-in-out
        md:static md:z-auto md:w-56 md:translate-x-0
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
      `}
    >

      {/* Logo */}
      <div className="px-5 py-5">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600">
            <Zap className="h-4 w-4 text-white" strokeWidth={2.5} />
          </div>
          <span className="text-[15px] font-bold tracking-tight text-zinc-900">
            InvoiceZap
          </span>
        </Link>
      </div>

      {/* Primary nav */}
      <nav className="flex-1 space-y-0.5 px-3 pt-1">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onClose}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive(href)
                ? "bg-teal-50 text-teal-700"
                : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800"
            }`}
          >
            <Icon
              className={`h-4 w-4 flex-shrink-0 ${isActive(href) ? "text-teal-600" : "text-zinc-400"}`}
            />
            {label}
          </Link>
        ))}
      </nav>

      {/* Upgrade CTA — hidden for Pro users */}
      {!isPro && (
        <div className="px-3 pb-3">
          <Link
            href="/dashboard/upgrade"
            className="flex items-center gap-2.5 rounded-lg bg-gradient-to-r from-teal-500 to-teal-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            <Zap className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2.5} />
            Upgrade to Pro
          </Link>
        </div>
      )}

      {/* Divider */}
      <div className="mx-3 border-t border-zinc-100" />

      {/* User footer */}
      <div className="flex items-center gap-3 px-4 py-4">
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
          {initials(user?.displayName)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-zinc-800">
            {user?.displayName || "Account"}
          </p>
          <p className="truncate text-[11px] text-zinc-400">{user?.email}</p>
        </div>
        <button
          onClick={handleSignOut}
          title="Sign out"
          className="flex-shrink-0 rounded-md p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  );
}
