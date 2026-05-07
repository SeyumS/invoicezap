import { Resend } from "resend";
import type { InvoiceDoc } from "@/types";
import type { InvoicePDFUser } from "@/lib/generateInvoicePDF";
import { invoiceEmailHTML } from "@/lib/emails/invoiceEmail";
import { reminderEmailHTML, reminderEmailSubject } from "@/lib/emails/reminderEmail";

// ── Client singleton ──────────────────────────────────────────────────────────

const resend = new Resend(process.env.RESEND_API_KEY);

// Sender address — set RESEND_FROM_EMAIL in env (must be a verified domain in Resend).
// Falls back to onboarding@resend.dev for local testing only.
const FROM =
  process.env.RESEND_FROM_EMAIL ?? "InvoiceZap <onboarding@resend.dev>";

// ── Helpers ───────────────────────────────────────────────────────────────────

interface SendResult {
  id?: string;
  error?: string;
}

async function send(options: {
  to: string;
  subject: string;
  html: string;
}): Promise<SendResult> {
  const { data, error } = await resend.emails.send({
    from: FROM,
    to: options.to,
    subject: options.subject,
    html: options.html,
  });

  if (error) return { error: error.message };
  return { id: data?.id };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Send the initial invoice email to a client.
 * @param to          Recipient email address
 * @param invoice     The InvoiceDoc from Firestore
 * @param user        Sender's name and email (shown in the email body)
 * @param paymentLink URL the client clicks to pay
 */
export async function sendInvoiceEmail(
  to: string,
  invoice: InvoiceDoc,
  user: InvoicePDFUser,
  paymentLink: string,
): Promise<SendResult> {
  return send({
    to,
    subject: `Invoice ${invoice.number} from ${user.name} — $${invoice.total.toFixed(2)} due`,
    html: invoiceEmailHTML(invoice, user, paymentLink),
  });
}

/**
 * Send an overdue payment reminder to a client.
 * @param to           Recipient email address
 * @param invoice      The InvoiceDoc from Firestore
 * @param user         Sender's name and email
 * @param paymentLink  URL the client clicks to pay
 * @param daysOverdue  Number of days past the due date (drives urgency tone)
 */
export async function sendReminderEmail(
  to: string,
  invoice: InvoiceDoc,
  user: InvoicePDFUser,
  paymentLink: string,
  daysOverdue: number,
): Promise<SendResult> {
  return send({
    to,
    subject: reminderEmailSubject(invoice, user, daysOverdue),
    html: reminderEmailHTML(invoice, user, paymentLink, daysOverdue),
  });
}
