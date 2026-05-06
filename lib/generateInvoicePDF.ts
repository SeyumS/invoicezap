import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import type { InvoiceDoc } from "@/types";

// ── Types ─────────────────────────────────────────────────────────────────────

type RGB = [number, number, number];

export interface InvoicePDFUser {
  name: string;
  email?: string;
}

// ── Palette ───────────────────────────────────────────────────────────────────

const TEAL: RGB    = [29,  158, 117];  // #1D9E75
const DARK: RGB    = [31,  41,  55];   // zinc-800
const MID: RGB     = [107, 114, 128];  // zinc-500
const BORDER: RGB  = [229, 231, 235];  // zinc-200
const ALT: RGB     = [249, 250, 251];  // zinc-50

// ── Helpers ───────────────────────────────────────────────────────────────────

// Explicit 3-arg calls avoid TypeScript overload-resolution issues with spread
const tc = (d: jsPDF, [r, g, b]: RGB) => d.setTextColor(r, g, b);
const dc = (d: jsPDF, [r, g, b]: RGB) => d.setDrawColor(r, g, b);

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

const fmtTs = (ts: { toDate(): Date } | null | undefined): string =>
  ts ? format(ts.toDate(), "MMMM d, yyyy") : "";

// ── Core builder ──────────────────────────────────────────────────────────────

function buildDoc(invoice: InvoiceDoc, user: InvoicePDFUser): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W  = doc.internal.pageSize.getWidth();   // 210 mm
  const H  = doc.internal.pageSize.getHeight();  // 297 mm
  const M  = 20;                                  // margin

  const issueDate = fmtTs(invoice.issueDate ?? invoice.createdAt);
  const dueDate   = fmtTs(invoice.dueDate);

  let y = M;

  // ── HEADER ─────────────────────────────────────────────────────────────────

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  tc(doc, DARK);
  doc.text(user.name || "Your Business", M, y);

  doc.setFontSize(26);
  tc(doc, TEAL);
  doc.text("INVOICE", W - M, y, { align: "right" });

  y += 5.5;

  if (user.email) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    tc(doc, MID);
    doc.text(user.email, M, y);
  }

  y += 9;

  // Teal rule
  dc(doc, TEAL);
  doc.setLineWidth(0.6);
  doc.line(M, y, W - M, y);

  y += 11;

  // ── TWO-COLUMN BLOCK: BILL TO (left) + INVOICE DETAILS (right) ────────────

  const col2X    = M + 92;
  const blockY   = y;

  // Column labels
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  tc(doc, TEAL);
  doc.text("BILL TO",          M,     blockY);
  doc.text("INVOICE DETAILS",  col2X, blockY);

  // Right column — fixed 7 mm rows
  const details: { label: string; value: string }[] = [
    { label: "No.",    value: invoice.number },
    { label: "Issued", value: issueDate },
    { label: "Due",    value: dueDate },
  ];

  let rightY = blockY + 7;
  for (const { label, value } of details) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    tc(doc, MID);
    doc.text(label, col2X, rightY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    tc(doc, DARK);
    doc.text(value, W - M, rightY, { align: "right" });
    rightY += 7;
  }

  // Left column — flows with content length
  let leftY = blockY + 7;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  tc(doc, DARK);
  doc.text(invoice.clientName, M, leftY);
  leftY += 6.5;

  if (invoice.clientCompany) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    tc(doc, MID);
    doc.text(invoice.clientCompany, M, leftY);
    leftY += 6;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  tc(doc, MID);
  doc.text(invoice.clientEmail, M, leftY);
  leftY += 6;

  if (invoice.clientAddress) {
    const lines = doc.splitTextToSize(invoice.clientAddress, 85) as string[];
    doc.setFontSize(8);
    for (const line of lines) {
      doc.text(line, M, leftY);
      leftY += 5;
    }
  }

  // ── LINE ITEMS TABLE ───────────────────────────────────────────────────────

  const tableY = Math.max(leftY, rightY) + 8;

  autoTable(doc, {
    startY: tableY,
    head: [["Description", "Qty", "Rate", "Amount"]],
    body: invoice.lineItems.map((item) => [
      item.description,
      String(item.qty),
      fmt(item.rate),
      fmt(item.qty * item.rate),
    ]),
    theme: "plain",
    headStyles: {
      fillColor: TEAL,
      textColor: [255, 255, 255] as RGB,
      fontStyle: "bold",
      fontSize: 8.5,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: DARK,
      cellPadding: { top: 3.5, bottom: 3.5, left: 4, right: 4 },
      lineColor: BORDER,
      lineWidth: 0.15,
    },
    alternateRowStyles: { fillColor: ALT },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { halign: "right", cellWidth: 16 },
      2: { halign: "right", cellWidth: 32 },
      3: { halign: "right", cellWidth: 32 },
    },
    margin: { left: M, right: M },
  });

  // lastAutoTable is attached to the doc at runtime by jspdf-autotable
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const afterTable = ((doc as any).lastAutoTable?.finalY ?? tableY) + 8;

  // ── TOTALS ─────────────────────────────────────────────────────────────────

  let tY   = afterTable;
  const lX = W - M - 55;  // left edge of totals column

  const subtotalRows: { label: string; value: string }[] = [
    { label: "Subtotal", value: fmt(invoice.subtotal) },
    ...(invoice.tax > 0 ? [{ label: "Tax", value: fmt(invoice.tax) }] : []),
  ];

  for (const { label, value } of subtotalRows) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    tc(doc, MID);
    doc.text(label, lX, tY);
    tc(doc, DARK);
    doc.text(value, W - M, tY, { align: "right" });
    tY += 7;
  }

  dc(doc, BORDER);
  doc.setLineWidth(0.3);
  doc.line(lX, tY, W - M, tY);
  tY += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  tc(doc, DARK);
  doc.text("Total", lX, tY);
  tc(doc, TEAL);
  doc.text(fmt(invoice.total), W - M, tY, { align: "right" });

  // ── NOTES ──────────────────────────────────────────────────────────────────

  if (invoice.notes) {
    tY += 14;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    tc(doc, TEAL);
    doc.text("NOTES", M, tY);
    tY += 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    tc(doc, MID);
    const noteLines = doc.splitTextToSize(invoice.notes, W - 2 * M) as string[];
    for (const line of noteLines) {
      doc.text(line, M, tY);
      tY += 5;
    }
  }

  // ── FOOTER ─────────────────────────────────────────────────────────────────

  const footerY = H - 14;
  dc(doc, BORDER);
  doc.setLineWidth(0.3);
  doc.line(M, footerY - 6, W - M, footerY - 6);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  tc(doc, MID);
  doc.text(
    `Payment due by ${dueDate}. Thank you for your business.`,
    W / 2,
    footerY,
    { align: "center" },
  );

  return doc;
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Renders the invoice as a PDF and returns a blob URL for previewing/downloading. */
export function generateInvoicePDF(invoice: InvoiceDoc, user: InvoicePDFUser): string {
  return URL.createObjectURL(buildDoc(invoice, user).output("blob"));
}

/** Triggers an immediate browser download of the invoice PDF. */
export function downloadInvoicePDF(invoice: InvoiceDoc, user: InvoicePDFUser): void {
  buildDoc(invoice, user).save(`${invoice.number}.pdf`);
}
