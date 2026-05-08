import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { sendInvoiceEmail } from "@/lib/resend";
import type { Invoice, InvoiceDoc, ReminderType, User } from "@/types";

// ── Stripe singleton ──────────────────────────────────────────────────────────

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");

// ── Helpers ───────────────────────────────────────────────────────────────────

function unauthorized(msg: string) {
  return NextResponse.json({ error: msg }, { status: 401 });
}
function badRequest(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}
function serverError(msg: string) {
  return NextResponse.json({ error: msg }, { status: 500 });
}

/** Extract and verify the Firebase ID token from the Authorization header. */
async function verifyToken(req: NextRequest): Promise<string | null> {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return decoded.uid;
  } catch {
    return null;
  }
}

/** Days offsets for the three reminder types. */
const REMINDER_SCHEDULE: { type: ReminderType; days: number }[] = [
  { type: "7day",  days: 7  },
  { type: "14day", days: 14 },
  { type: "30day", days: 30 },
];

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(9, 0, 0, 0); // 9 AM on the target day
  return d;
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // ── 1. Authenticate ───────────────────────────────────────────────────────

  const uid = await verifyToken(req);
  if (!uid) return unauthorized("Missing or invalid auth token");

  // ── 2. Parse body ─────────────────────────────────────────────────────────

  let body: { invoiceId?: unknown };
  try {
    body = await req.json();
  } catch {
    return badRequest("Request body must be JSON");
  }

  const { invoiceId } = body;
  if (!invoiceId || typeof invoiceId !== "string") {
    return badRequest("invoiceId is required");
  }

  // ── 3. Fetch invoice + user from Firestore ────────────────────────────────

  const [invoiceSnap, userSnap] = await Promise.all([
    adminDb.doc(`users/${uid}/invoices/${invoiceId}`).get(),
    adminDb.doc(`users/${uid}`).get(),
  ]);

  if (!invoiceSnap.exists) return badRequest("Invoice not found");
  if (!userSnap.exists)    return serverError("User profile not found");

  const invoiceData = invoiceSnap.data() as Invoice;
  const userData    = userSnap.data() as User;

  // Guard: don't re-send an already sent/paid invoice
  if (invoiceData.status === "paid") {
    return badRequest("Invoice is already paid");
  }

  // ── Free plan monthly invoice limit ──────────────────────────────────────

  if (userData.plan === "free") {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const countSnap = await adminDb
      .collection(`users/${uid}/invoices`)
      .where("createdAt", ">=", Timestamp.fromDate(monthStart))
      .count()
      .get();

    if (countSnap.data().count >= 3) {
      return NextResponse.json(
        {
          error:   "limit_reached",
          message: "You've reached the 3 invoice limit for the free plan. Upgrade to Pro for unlimited invoices.",
        },
        { status: 403 },
      );
    }
  }

  const invoice: InvoiceDoc = { id: invoiceId, ...invoiceData };
  const user = { name: userData.name, email: userData.email };

  // ── 4. Create Stripe payment link ─────────────────────────────────────────

  let paymentLink: string;
  try {
    // Stripe amounts are in the smallest currency unit (cents for USD)
    const amountCents = Math.round(invoice.total * 100);

    const price = await stripe.prices.create({
      currency: "usd",
      unit_amount: amountCents,
      product_data: {
        name: `Invoice ${invoice.number} — ${userData.name}`,
        metadata: { invoiceId, uid },
      },
    });

    const link = await stripe.paymentLinks.create({
      line_items: [{ price: price.id, quantity: 1 }],
      metadata: { invoiceId, uid },
      // Declaratively stamp every PaymentIntent created from this link so
      // the payment_intent.succeeded webhook can resolve invoiceId + uid.
      payment_intent_data: { metadata: { invoiceId, uid } },
      after_completion: {
        type: "redirect",
        redirect: {
          url: `${process.env.NEXT_PUBLIC_APP_URL}/invoice-paid?invoice=${invoiceId}`,
        },
      },
    });

    paymentLink = link.url;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Stripe error";
    return serverError(`Failed to create payment link: ${msg}`);
  }

  // ── 5. Send invoice email via Resend ──────────────────────────────────────

  const { error: emailError } = await sendInvoiceEmail(
    invoice.clientEmail,
    invoice,
    user,
    paymentLink,
  );

  if (emailError) {
    // Email failure is non-fatal for the Stripe link creation, but we surface it
    return serverError(`Email failed to send: ${emailError}`);
  }

  // ── 6. Update invoice status → "sent" + set sentAt ───────────────────────

  const invoiceRef = adminDb.doc(`users/${uid}/invoices/${invoiceId}`);
  await invoiceRef.update({
    status: "sent",
    sentAt: FieldValue.serverTimestamp(),
    paymentLink,
  });

  // ── 7. Schedule reminder documents ───────────────────────────────────────

  const remindersCol = adminDb.collection(`users/${uid}/reminders`);
  const reminderWrites = REMINDER_SCHEDULE.map(({ type, days }) =>
    remindersCol.add({
      invoiceId,
      type,
      scheduledFor: Timestamp.fromDate(daysFromNow(days)),
      sent: false,
    }),
  );
  await Promise.all(reminderWrites);

  // ── Done ──────────────────────────────────────────────────────────────────

  return NextResponse.json({
    success: true,
    paymentLink,
    message: `Invoice sent to ${invoice.clientEmail}`,
  });
}
