import type { InvoiceDoc } from "@/types";
import type { InvoicePDFUser } from "@/lib/generateInvoicePDF";

// ── Helpers ───────────────────────────────────────────────────────────────────

function esc(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmt(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(n);
}

function fmtTs(ts: { toDate(): Date } | null | undefined): string {
  if (!ts) return "—";
  return ts.toDate().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// ── Design tokens ─────────────────────────────────────────────────────────────

const TEAL   = "#1D9E75";
const DARK   = "#1F2937";
const MID    = "#6B7280";
const BORDER = "#E5E7EB";
const ALT    = "#F9FAFB";
const BG     = "#F4F4F5";
const WHITE  = "#FFFFFF";

// Urgency levels scale with daysOverdue
interface UrgencyLevel {
  accentColor: string;
  bannerBg: string;
  bannerText: string;
  subject: string;        // used externally for email subject
  headline: string;
  subheadline: string;
  ctaLabel: string;
  closing: string;
}

function getUrgency(daysOverdue: number, invoice: InvoiceDoc, user: InvoicePDFUser): UrgencyLevel {
  const total = fmt(invoice.total);
  const dueDate = fmtTs(invoice.dueDate);
  const sender = esc(user.name);

  if (daysOverdue <= 7) {
    return {
      accentColor: TEAL,
      bannerBg: "#ECFDF5",
      bannerText: "#065F46",
      subject: `Friendly reminder: Invoice ${invoice.number} is overdue`,
      headline: "Just a friendly reminder",
      subheadline: `Invoice <strong>${esc(invoice.number)}</strong> from ${sender} for <strong>${total}</strong> was due on ${dueDate}. This is just a gentle nudge — please arrange payment at your earliest convenience.`,
      ctaLabel: `Pay ${total}`,
      closing: "Thank you for your prompt attention to this matter.",
    };
  }

  if (daysOverdue <= 14) {
    return {
      accentColor: "#D97706",
      bannerBg: "#FFFBEB",
      bannerText: "#92400E",
      subject: `Payment overdue: Invoice ${invoice.number} — ${daysOverdue} days past due`,
      headline: "Your payment is overdue",
      subheadline: `Invoice <strong>${esc(invoice.number)}</strong> for <strong>${total}</strong> from ${sender} is now <strong>${daysOverdue} days overdue</strong> (due ${dueDate}). Please make payment as soon as possible to avoid any further delays.`,
      ctaLabel: `Pay ${total} Now`,
      closing: "If you have already sent payment, please disregard this notice.",
    };
  }

  // 15+ days: urgent
  return {
    accentColor: "#DC2626",
    bannerBg: "#FEF2F2",
    bannerText: "#991B1B",
    subject: `Action required: Invoice ${invoice.number} is ${daysOverdue} days overdue`,
    headline: "Urgent: Payment required",
    subheadline: `Invoice <strong>${esc(invoice.number)}</strong> for <strong>${total}</strong> from ${sender} is now <strong>${daysOverdue} days past due</strong> (due ${dueDate}). Immediate payment is required. Please take action today to resolve this outstanding balance.`,
    ctaLabel: `Pay ${total} Immediately`,
    closing: "If you are experiencing difficulties, please contact us to discuss payment options.",
  };
}

// ── Main export ───────────────────────────────────────────────────────────────

export function reminderEmailHTML(
  invoice: InvoiceDoc,
  user: InvoicePDFUser,
  paymentLink: string,
  daysOverdue: number,
): string {
  const u = getUrgency(daysOverdue, invoice, user);
  const dueDate = fmtTs(invoice.dueDate);

  const accentBorder = `border-top:4px solid ${u.accentColor}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${esc(u.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:40px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- Logo header -->
          <tr>
            <td style="background:${WHITE};${accentBorder};border-radius:12px 12px 0 0;padding:28px 40px 20px;">
              <span style="font-size:22px;font-weight:800;color:${TEAL};letter-spacing:-0.5px;">InvoiceZap</span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="background:${WHITE};padding:0 40px 36px;border-radius:0 0 12px 12px;">

              <!-- Urgency banner -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td style="background:${u.bannerBg};border:1px solid ${u.accentColor}33;border-radius:8px;padding:14px 18px;">
                    <p style="margin:0;font-size:13px;font-weight:700;color:${u.bannerText};">
                      &#9888;&#65039; Invoice overdue by ${daysOverdue} day${daysOverdue !== 1 ? "s" : ""}
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Headline -->
              <p style="margin:0 0 10px;font-size:22px;font-weight:700;color:${DARK};">
                ${esc(u.headline)}
              </p>
              <p style="margin:0 0 28px;font-size:15px;color:${MID};line-height:1.6;">
                ${u.subheadline}
              </p>

              <!-- Invoice summary -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background:${ALT};border:1px solid ${BORDER};border-radius:8px;margin-bottom:32px;">
                <tr>
                  <td style="padding:14px 20px;border-bottom:1px solid ${BORDER};">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${MID};">Invoice number</td>
                        <td style="font-size:13px;font-weight:700;color:${DARK};text-align:right;font-family:monospace;">${esc(invoice.number)}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 20px;border-bottom:1px solid ${BORDER};">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${MID};">Due date</td>
                        <td style="font-size:13px;font-weight:700;color:${u.accentColor};text-align:right;">${dueDate}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${MID};">Amount due</td>
                        <td style="font-size:16px;font-weight:800;color:${u.accentColor};text-align:right;">${fmt(invoice.total)}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Line items (collapsed summary) -->
              <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid ${BORDER};border-radius:8px;overflow:hidden;margin-bottom:32px;">
                <thead>
                  <tr style="background:${DARK};">
                    <th style="padding:9px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${WHITE};text-align:left;">Description</th>
                    <th style="padding:9px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${WHITE};text-align:right;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${invoice.lineItems
                    .map(
                      (item, i) => `
                  <tr style="background:${i % 2 === 1 ? ALT : WHITE};">
                    <td style="padding:9px 14px;font-size:13px;color:${DARK};border-bottom:1px solid ${BORDER};">${esc(item.description)}</td>
                    <td style="padding:9px 14px;font-size:13px;color:${DARK};text-align:right;border-bottom:1px solid ${BORDER};">${fmt(item.qty * item.rate)}</td>
                  </tr>`,
                    )
                    .join("")}
                </tbody>
                <tfoot>
                  <tr style="border-top:2px solid ${BORDER};">
                    <td style="padding:12px 14px;font-size:14px;font-weight:700;color:${DARK};">Total due</td>
                    <td style="padding:12px 14px;font-size:14px;font-weight:800;color:${u.accentColor};text-align:right;">${fmt(invoice.total)}</td>
                  </tr>
                </tfoot>
              </table>

              <!-- CTA button -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                <tr>
                  <td align="center">
                    <a href="${esc(paymentLink)}"
                       style="display:inline-block;background:${u.accentColor};color:${WHITE};font-size:15px;font-weight:700;text-decoration:none;padding:14px 40px;border-radius:8px;letter-spacing:0.01em;">
                      ${esc(u.ctaLabel)}
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Closing note -->
              <p style="margin:0;font-size:13px;color:${MID};text-align:center;line-height:1.6;">
                ${esc(u.closing)}<br/>
                Questions? Contact ${esc(user.email ?? user.name)}.
              </p>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;line-height:1.6;">
                This reminder was sent via <strong style="color:${MID};">InvoiceZap</strong> on behalf of ${esc(user.name)}.<br/>
                If you believe this was sent in error, please contact them directly.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Returns the email subject line — call this alongside reminderEmailHTML. */
export function reminderEmailSubject(
  invoice: InvoiceDoc,
  user: InvoicePDFUser,
  daysOverdue: number,
): string {
  return getUrgency(daysOverdue, invoice, user).subject;
}
