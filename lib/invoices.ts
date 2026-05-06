import {
  collection,
  addDoc,
  getDoc,
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
  query,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Invoice, InvoiceDoc, InvoiceStatus } from "@/types";

const invoicesRef = (uid: string) =>
  collection(db, "users", uid, "invoices");

// ── Number generation ─────────────────────────────────────────────────────────

export async function getNextInvoiceNumber(uid: string): Promise<string> {
  const q = query(invoicesRef(uid), orderBy("createdAt", "desc"), limit(1));
  const snap = await getDocs(q);

  if (snap.empty) return "INV-001";

  const lastNumber: string = snap.docs[0].data()?.number ?? "";
  const match = lastNumber.match(/(\d+)$/);
  if (!match) return "INV-001";

  const next = parseInt(match[1], 10) + 1;
  const prefix = lastNumber.slice(0, lastNumber.length - match[1].length);
  return `${prefix}${String(next).padStart(match[1].length, "0")}`;
}

// ── Reads ─────────────────────────────────────────────────────────────────────

export async function getInvoices(uid: string): Promise<InvoiceDoc[]> {
  const q = query(invoicesRef(uid), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Invoice) }));
}

export async function getInvoice(
  uid: string,
  invoiceId: string
): Promise<InvoiceDoc | null> {
  const snap = await getDoc(doc(db, "users", uid, "invoices", invoiceId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Invoice) };
}

// ── Writes ────────────────────────────────────────────────────────────────────

export async function createInvoice(
  uid: string,
  data: Omit<Invoice, "createdAt" | "sentAt" | "paidAt">
): Promise<string> {
  const ref = await addDoc(invoicesRef(uid), {
    ...data,
    sentAt: data.status === "sent" ? serverTimestamp() : null,
    paidAt: null,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateInvoiceStatus(
  uid: string,
  invoiceId: string,
  status: InvoiceStatus
): Promise<void> {
  const updates: Record<string, unknown> = { status };
  if (status === "sent") updates.sentAt = serverTimestamp();
  if (status === "paid") updates.paidAt = serverTimestamp();
  await updateDoc(doc(db, "users", uid, "invoices", invoiceId), updates);
}
