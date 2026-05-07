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

// ── Shared design tokens (inline — Gmail strips external CSS) ─────────────────

const TEAL    = "#1D9E75";
const DARK    = "#1F2937";
const MID     = "#6B7280";
const BORDER  = "#E5E7EB";
const ALT     = "#F9FAFB";
const BG      = "#F4F4F5";
const WHITE   = "#FFFFFF";
const RED_ACCENT = "#DC2626";

// ── Sub-components ────────────────────────────────────────────────────────────

function lineItemsTable(invoice: InvoiceDoc): string {
  const rows = invoice.lineItems
    .map(
      (item, i) => `
      <tr style="background:${i % 2 === 1 ? ALT : WHITE}">
        <td style="padding:10px 14px;font-size:13px;color:${DARK};border-bottom:1px solid ${BORDER};">${esc(item.description)}</td>
        <td style="padding:10px 14px;font-size:13px;color:${MID};text-align:center;border-bottom:1px solid ${BORDER};">${item.qty}</td>
        <td style="padding:10px 14px;font-size:13px;color:${MID};text-align:right;border-bottom:1px solid ${BORDER};">${fmt(item.rate)}</td>
        <td style="padding:10px 14px;font-size:13px;color:${DARK};font-weight:600;text-align:right;border-bottom:1px solid ${BORDER};">${fmt(item.qty * item.rate)}</td>
      </tr>`,
    )
    .join("");

  const taxRow =
    invoice.tax > 0
      ? `<tr>
           <td colspan="3" style="padding:8px 14px;font-size:13px;color:${MID};text-align:right;">Tax</td>
           <td style="padding:8px 14px;font-size:13px;color:${DARK};text-align:right;">${fmt(invoice.tax)}</td>
         </tr>`
      : "";

  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid ${BORDER};border-radius:8px;overflow:hidden;margin:24px 0;">
      <thead>
        <tr style="background:${TEAL};">
          <th style="padding:10px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${WHITE};text-align:left;">Description</th>
          <th style="padding:10px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${WHITE};text-align:center;">Qty</th>
          <th style="padding:10px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${WHITE};text-align:right;">Rate</th>
          <th style="padding:10px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${WHITE};text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3" style="padding:8px 14px;font-size:13px;color:${MID};text-align:right;">Subtotal</td>
          <td style="padding:8px 14px;font-size:13px;color:${DARK};text-align:right;">${fmt(invoice.subtotal)}</td>
        </tr>
        ${taxRow}
        <tr style="border-top:2px solid ${BORDER};">
          <td colspan="3" style="padding:12px 14px;font-size:15px;font-weight:700;color:${DARK};text-align:right;">Total</td>
          <td style="padding:12px 14px;font-size:15px;font-weight:700;color:${TEAL};text-align:right;">${fmt(invoice.total)}</td>
        </tr>
      </tfoot>
    </table>`;
}

// ── Main export ───────────────────────────────────────────────────────────────

export function invoiceEmailHTML(
  invoice: InvoiceDoc,
  user: InvoicePDFUser,
  paymentLink: string,
): string {
  const issueDate = fmtTs(invoice.issueDate ?? invoice.createdAt);
  const dueDate   = fmtTs(invoice.dueDate);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Invoice ${esc(invoice.number)} from ${esc(user.name)}</title>
</head>
<body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:40px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- Logo header -->
          <tr>
            <td style="background:${WHITE};border-top:4px solid ${TEAL};border-radius:12px 12px 0 0;padding:28px 40px 20px;">
              <span style="font-size:22px;font-weight:800;color:${TEAL};letter-spacing:-0.5px;">InvoiceZap</span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="background:${WHITE};padding:0 40px 36px;border-radius:0 0 12px 12px;">

              <!-- Greeting -->
              <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:${DARK};">
                You have a new invoice
              </p>
              <p style="margin:0 0 28px;font-size:15px;color:${MID};line-height:1.5;">
                <strong style="color:${DARK};">${esc(user.name)}</strong> has sent you invoice
                <strong style="color:${DARK};">${esc(invoice.number)}</strong>.
                Please review the details below and complete payment by the due date.
              </p>

              <!-- Invoice meta box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background:${ALT};border:1px solid ${BORDER};border-radius:8px;margin-bottom:24px;">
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
                        <td style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${MID};">Issue date</td>
                        <td style="font-size:13px;color:${DARK};text-align:right;">${issueDate}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${MID};">Due date</td>
                        <td style="font-size:13px;font-weight:700;color:${DARK};text-align:right;">${dueDate}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Line items -->
              ${lineItemsTable(invoice)}

              <!-- CTA button -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:32px 0 24px;">
                <tr>
                  <td align="center">
                    <a href="${esc(paymentLink)}"
                       style="display:inline-block;background:${TEAL};color:${WHITE};font-size:15px;font-weight:700;text-decoration:none;padding:14px 40px;border-radius:8px;letter-spacing:0.01em;">
                      Pay ${fmt(invoice.total)} Now
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Due date nudge -->
              <p style="margin:0;font-size:13px;color:${MID};text-align:center;line-height:1.6;">
                Payment is due by <strong style="color:${DARK};">${dueDate}</strong>.<br/>
                If you have any questions, reply to this email or contact ${esc(user.email ?? user.name)}.
              </p>

              ${invoice.notes ? `
              <!-- Notes -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;border-top:1px solid ${BORDER};">
                <tr>
                  <td style="padding-top:20px;">
                    <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${TEAL};">Notes</p>
                    <p style="margin:0;font-size:13px;color:${MID};line-height:1.6;white-space:pre-line;">${esc(invoice.notes)}</p>
                  </td>
                </tr>
              </table>` : ""}

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;line-height:1.6;">
                This invoice was sent via <strong style="color:${MID};">InvoiceZap</strong>.<br/>
                If you did not expect this email, you can safely ignore it.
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
