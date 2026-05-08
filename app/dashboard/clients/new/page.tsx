"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/clients";
import { useToast } from "@/contexts/ToastContext";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  company: z.string().min(1, "Company is required"),
  address: z.string().min(1, "Address is required"),
  phone: z.string().min(1, "Phone is required"),
});

type FormValues = z.infer<typeof schema>;

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-zinc-700">{label}</label>
      {children}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

const inputClass =
  "rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent transition";

export default function NewClientPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormValues) {
    if (!user) return;
    setServerError(null);
    try {
      await createClient(user.uid, data);
      toast("Client created successfully");
      router.push("/dashboard/clients");
    } catch {
      setServerError("Failed to save client. Please try again.");
    }
  }

  return (
    <div className="p-6 sm:p-8 max-w-xl mx-auto">
      <Link
        href="/dashboard/clients"
        className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 transition-colors mb-8"
      >
        <ArrowLeft size={16} />
        Back to clients
      </Link>

      <h1 className="text-2xl font-semibold text-zinc-900 mb-8">New client</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <Field label="Full name" error={errors.name?.message}>
          <input
            {...register("name")}
            placeholder="Jane Smith"
            className={inputClass}
          />
        </Field>

        <Field label="Email" error={errors.email?.message}>
          <input
            {...register("email")}
            type="email"
            placeholder="jane@example.com"
            className={inputClass}
          />
        </Field>

        <Field label="Company" error={errors.company?.message}>
          <input
            {...register("company")}
            placeholder="Acme Inc."
            className={inputClass}
          />
        </Field>

        <Field label="Address" error={errors.address?.message}>
          <textarea
            {...register("address")}
            placeholder="123 Main St, City, State 00000"
            rows={3}
            className={`${inputClass} resize-none`}
          />
        </Field>

        <Field label="Phone" error={errors.phone?.message}>
          <input
            {...register("phone")}
            type="tel"
            placeholder="+1 (555) 000-0000"
            className={inputClass}
          />
        </Field>

        {serverError && (
          <p className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2">
            {serverError}
          </p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? "Saving…" : "Save client"}
          </button>
          <Link
            href="/dashboard/clients"
            className="text-sm text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
