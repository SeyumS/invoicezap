import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { sendReminderEmail } from "@/lib/resend";
import type { Invoice, User } from "@/types";

// ── Auth ──────────────────────────────────────────────────────────────────────

async function verifyToken(req: NextRequest): Promise<string | null> {
  const auth  = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return decoded.uid;
  } catch {
    return null;
  }
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const uid = await verifyToken(req);
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { invoiceId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  const { invoiceId } = body;
  if (!invoiceId || typeof invoiceId !== "string") {
    return NextResponse.json({ error: "invoiceId is required" }, { status: 400 });
  }

  const [invoiceSnap, userSnap] = await Promise.all([
    adminDb.doc(`users/${uid}/invoices/${invoiceId}`).get(),
    adminDb.doc(`users/${uid}`).get(),
  ]);

  if (!invoiceSnap.exists) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }
  if (!userSnap.exists) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const invoice = invoiceSnap.data() as Invoice;
  const user    = userSnap.data() as User;

  if (invoice.status === "paid") {
    return NextResponse.json({ error: "Invoice is already paid" }, { status: 400 });
  }

  const dueDate     = (invoice.dueDate as Timestamp).toDate();
  const now         = new Date();
  const msPerDay    = 1000 * 60 * 60 * 24;
  const daysOverdue = Math.max(0, Math.floor((now.getTime() - dueDate.getTime()) / msPerDay));

  const paymentLink =
    invoice.paymentLink ??
    `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/invoices/${invoiceId}`;

  const invoiceDoc = { id: invoiceId, ...invoice };
  const sender     = { name: user.name, email: user.email };

  const { error: emailError } = await sendReminderEmail(
    invoice.clientEmail,
    invoiceDoc,
    sender,
    paymentLink,
    daysOverdue,
  );

  if (emailError) {
    return NextResponse.json(
      { error: `Failed to send reminder: ${emailError}` },
      { status: 500 },
    );
  }

  return NextResponse.json({
    success: true,
    message: `Reminder sent to ${invoice.clientEmail}`,
    daysOverdue,
  });
}
