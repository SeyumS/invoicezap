"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { signUpWithEmail, signInWithGoogle, getAuthError } from "@/lib/auth";
import { useAuth } from "@/contexts/AuthContext";

const schema = z
  .object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "At least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;

const inputClass =
  "w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

async function createUserDoc(uid: string, name: string, email: string) {
  await setDoc(doc(db, "users", uid), {
    name,
    email,
    plan: "free",
    invoiceCount: 0,
    stripeCustomerId: null,
    createdAt: serverTimestamp(),
  });
}

async function ensureUserDoc(uid: string, name: string, email: string) {
  await setDoc(
    doc(db, "users", uid),
    { name, email, plan: "free", invoiceCount: 0, stripeCustomerId: null, createdAt: serverTimestamp() },
    { merge: true },
  );
}

export default function SignupPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Redirect once auth resolves (handles Google redirect return)
  useEffect(() => {
    if (!authLoading && user) router.push("/dashboard/clients");
  }, [user, authLoading, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormValues) {
    setAuthError(null);
    try {
      const credential = await signUpWithEmail(data.email, data.password);
      await createUserDoc(credential.user.uid, data.name, data.email);
      router.push("/dashboard/clients");
    } catch (err) {
      setAuthError(getAuthError(err));
    }
  }

  async function handleGoogle() {
    setAuthError(null);
    setGoogleLoading(true);
    try {
      const credential = await signInWithGoogle();
      document.cookie = "__session=1; path=/; max-age=86400; SameSite=Lax";
      await ensureUserDoc(credential.user.uid, credential.user.displayName ?? "", credential.user.email ?? "");
      router.push("/dashboard/clients");
    } catch (err) {
      setAuthError(getAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  }

  const busy = isSubmitting || googleLoading;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-[368px]">
        {/* Logo */}
        <div className="mb-7 text-center">
          <span className="text-[26px] font-bold tracking-tight text-teal-600">
            InvoiceZap
          </span>
          <p className="mt-1.5 text-[13px] text-zinc-500">
            Create your free account
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-zinc-200 bg-white px-8 py-7 shadow-[0_2px_16px_-2px_rgba(0,0,0,0.08)]">
          {/* Google */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-200 bg-white py-2.5 text-[13px] font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50"
          >
            <GoogleIcon />
            Continue with Google
          </button>

          {/* Divider */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-100" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-[11px] font-medium uppercase tracking-widest text-zinc-400">
                or
              </span>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
                Full name
              </label>
              <input
                {...register("name")}
                placeholder="Jane Smith"
                autoComplete="name"
                className={inputClass}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
                Email
              </label>
              <input
                {...register("email")}
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                className={inputClass}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
                Password
              </label>
              <input
                {...register("password")}
                type="password"
                placeholder="••••••••"
                autoComplete="new-password"
                className={inputClass}
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
                Confirm password
              </label>
              <input
                {...register("confirmPassword")}
                type="password"
                placeholder="••••••••"
                autoComplete="new-password"
                className={inputClass}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {authError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-600">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 w-full rounded-lg bg-teal-600 py-2.5 text-[13px] font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Creating account…" : "Create account"}
            </button>
          </form>
        </div>

        {/* Footer link */}
        <p className="mt-5 text-center text-[13px] text-zinc-400">
          Already have an account?{" "}
          <Link
            href="/auth/login"
            className="font-medium text-zinc-600 transition hover:text-teal-600"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
