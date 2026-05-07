import { Timestamp } from "firebase/firestore";

// ── users/{uid} ──────────────────────────────────────────────────────────────

export type Plan = "free" | "pro";

export interface User {
  name: string;
  email: string;
  plan: Plan;
  invoiceCount: number;
  createdAt: Timestamp;
  stripeCustomerId: string | null;
}

// ── users/{uid}/clients/{clientId} ───────────────────────────────────────────

export interface Client {
  name: string;
  email: string;
  company: string;
  address: string;
  phone: string;
  invoiceCount: number;
  createdAt: Timestamp;
}

// ── users/{uid}/invoices/{invoiceId} ─────────────────────────────────────────

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";

export interface LineItem {
  description: string;
  qty: number;
  rate: number;
}

export interface Invoice {
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientCompany?: string;
  clientAddress?: string;
  number: string;
  issueDate: Timestamp;
  lineItems: LineItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: InvoiceStatus;
  dueDate: Timestamp;
  notes?: string;
  paymentLink?: string;
  sentAt: Timestamp | null;
  paidAt: Timestamp | null;
  createdAt: Timestamp;
}

// ── users/{uid}/reminders/{reminderId} ───────────────────────────────────────

export type ReminderType = "7day" | "14day" | "30day";

export interface Reminder {
  invoiceId: string;
  scheduledFor: Timestamp;
  type: ReminderType;
  sent: boolean;
  sentAt?: Timestamp;
}

// ── Firestore document shapes with IDs (for reads) ───────────────────────────

export interface UserDoc extends User {
  uid: string;
}

export interface ClientDoc extends Client {
  id: string;
}

export interface InvoiceDoc extends Invoice {
  id: string;
}

export interface ReminderDoc extends Reminder {
  id: string;
}
