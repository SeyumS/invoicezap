import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { Resend } from "resend";

// ── Singletons ────────────────────────────────────────────────────────────────

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");
const resend  = new Resend(process.env.RESEND_API_KEY);
const FROM    = process.env.RESEND_FROM_EMAIL ?? "InvoiceZap <onboarding@resend.dev>";

// ── Raw body — Next.js App Router gives us a Request with a readable body.
// Stripe requires the exact raw bytes to verify the signature.
export const runtime = "nodejs";

// ── Helpers ───────────────────────────────────────────────────────────────────

async function findUidByCustomerId(customerId: string): Promise<string | null> {
  const snap = await adminDb
    .collection("users")
    .where("stripeCustomerId", "==", customerId)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return snap.docs[0].id; // document ID is the uid
}

async function findUidBySubscription(subscriptionId: string): Promise<string | null> {
  // Metadata is the most direct path; fall back to customer lookup
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const uid = sub.metadata?.uid ?? null;
  if (uid) return uid;
  // Fall back: look up via customer ID
  return findUidByCustomerId(sub.customer as string);
}

// ── Payment-failed email ──────────────────────────────────────────────────────

async function sendPaymentFailedEmail(user: { name: string; email: string }, amount: number, currency: string) {
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const TEAL   = "#1D9E75";
  const DARK   = "#1F2937";
  const MID    = "#6B7280";
  const BG     = "#F4F4F5";
  const WHITE  = "#FFFFFF";
  const RED    = "#DC2626";

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><title>Payment failed</title></head>
<body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr>
          <td style="background:${WHITE};border-top:4px solid ${RED};border-radius:12px 12px 0 0;padding:28px 40px 20px;">
            <span style="font-size:22px;font-weight:800;color:${TEAL};">InvoiceZap</span>
          </td>
        </tr>
        <tr>
          <td style="background:${WHITE};padding:0 40px 36px;border-radius:0 0 12px 12px;">
            <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:${DARK};">Payment failed</p>
            <p style="margin:0 0 24px;font-size:15px;color:${MID};line-height:1.6;">
              Hi ${escHtml(user.name)}, we were unable to process your InvoiceZap Pro subscription
              payment of <strong style="color:${DARK};">${escHtml(formatted)}</strong>.
            </p>
            <p style="margin:0 0 28px;font-size:14px;color:${MID};line-height:1.6;">
              To keep your Pro features active, please update your payment method. Your account
              will remain on Pro until Stripe's retry period ends.
            </p>
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
              <tr><td align="center">
                <a href="${appUrl}/dashboard/upgrade"
                   style="display:inline-block;background:${RED};color:${WHITE};font-size:14px;font-weight:700;text-decoration:none;padding:13px 36px;border-radius:8px;">
                  Update payment method
                </a>
              </td></tr>
            </table>
            <p style="margin:0;font-size:12px;color:#9CA3AF;text-align:center;">
              If you have questions, reply to this email and we'll help you out.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#9CA3AF;">
              InvoiceZap · Subscription billing notification
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await resend.emails.send({
    from:    FROM,
    to:      user.email,
    subject: `Action required: Your InvoiceZap payment of ${formatted} failed`,
    html,
  });
}

function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ── Invoice-paid confirmation email (to the invoice owner) ────────────────────

async function sendInvoicePaidEmail(
  owner: { name: string; email: string },
  invoiceNumber: string,
  amount: number,
  currency: string,
  invoiceId: string,
) {
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const TEAL   = "#1D9E75";
  const DARK   = "#1F2937";
  const MID    = "#6B7280";
  const BG     = "#F4F4F5";
  const WHITE  = "#FFFFFF";
  const GREEN  = "#059669";

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><title>Invoice paid</title></head>
<body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr>
          <td style="background:${WHITE};border-top:4px solid ${GREEN};border-radius:12px 12px 0 0;padding:28px 40px 20px;">
            <span style="font-size:22px;font-weight:800;color:${TEAL};">InvoiceZap</span>
          </td>
        </tr>
        <tr>
          <td style="background:${WHITE};padding:0 40px 36px;border-radius:0 0 12px 12px;">
            <!-- Success icon -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
              <tr><td align="center">
                <div style="display:inline-block;width:56px;height:56px;background:#ECFDF5;border-radius:50%;text-align:center;line-height:56px;font-size:26px;">
                  &#10003;
                </div>
              </td></tr>
            </table>
            <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:${DARK};text-align:center;">
              You&apos;ve been paid!
            </p>
            <p style="margin:0 0 28px;font-size:15px;color:${MID};line-height:1.6;text-align:center;">
              Invoice <strong style="color:${DARK};">${escHtml(invoiceNumber)}</strong>
              has been paid in full.
            </p>
            <!-- Amount box -->
            <table width="100%" cellpadding="0" cellspacing="0"
                   style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;margin-bottom:28px;">
              <tr>
                <td style="padding:20px;text-align:center;">
                  <p style="margin:0 0 4px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#065F46;">
                    Amount received
                  </p>
                  <p style="margin:0;font-size:32px;font-weight:800;color:${GREEN};">
                    ${escHtml(formatted)}
                  </p>
                </td>
              </tr>
            </table>
            <!-- CTA -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
              <tr><td align="center">
                <a href="${appUrl}/dashboard/invoices/${encodeURIComponent(invoiceId)}"
                   style="display:inline-block;background:${TEAL};color:${WHITE};font-size:14px;font-weight:700;text-decoration:none;padding:13px 36px;border-radius:8px;">
                  View invoice
                </a>
              </td></tr>
            </table>
            <p style="margin:0;font-size:12px;color:#9CA3AF;text-align:center;">
              This payment has been recorded in your InvoiceZap dashboard.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#9CA3AF;">
              InvoiceZap &middot; Payment notification for ${escHtml(owner.name)}
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await resend.emails.send({
    from:    FROM,
    to:      owner.email,
    subject: `Your invoice ${invoiceNumber} has been paid — ${formatted} received`,
    html,
  });
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const sig    = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !secret) {
    return NextResponse.json({ error: "Missing signature or webhook secret" }, { status: 400 });
  }

  // Read raw bytes — Stripe signature verification requires the exact payload
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, secret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Signature verification failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // ── Event handlers ──────────────────────────────────────────────────────────

  try {
    switch (event.type) {

      // ── Successful checkout → upgrade to Pro ─────────────────────────────

      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        // We only care about subscription checkouts (not one-off payment links)
        if (session.mode !== "subscription") break;

        const uid        = session.metadata?.uid;
        const customerId = session.customer as string | null;

        if (!uid) {
          console.error("[webhook] checkout.session.completed: missing uid in metadata");
          break;
        }

        await adminDb.doc(`users/${uid}`).update({
          plan: "pro",
          ...(customerId ? { stripeCustomerId: customerId } : {}),
        });

        console.log(`[webhook] upgraded uid=${uid} to Pro`);
        break;
      }

      // ── Subscription cancelled / expired → downgrade to free ────────────

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const uid = sub.metadata?.uid ?? await findUidByCustomerId(sub.customer as string);

        if (!uid) {
          console.error("[webhook] customer.subscription.deleted: could not resolve uid");
          break;
        }

        await adminDb.doc(`users/${uid}`).update({ plan: "free" });
        console.log(`[webhook] downgraded uid=${uid} to free`);
        break;
      }

      // ── Payment failed → notify user ─────────────────────────────────────

      case "invoice.payment_failed": {
        const stripeInvoice = event.data.object as Stripe.Invoice;
        const customerId    = stripeInvoice.customer as string | null;

        // In Stripe v22 the subscription lives under invoice.parent.subscription_details
        const subDetails = stripeInvoice.parent?.type === "subscription_details"
          ? stripeInvoice.parent.subscription_details
          : null;
        const subscriptionId = subDetails
          ? (typeof subDetails.subscription === "string"
              ? subDetails.subscription
              : subDetails.subscription.id)
          : null;

        // Resolve uid: prefer subscription metadata, fall back to customer lookup
        let uid: string | null = null;
        if (subscriptionId) {
          uid = await findUidBySubscription(subscriptionId);
        } else if (customerId) {
          uid = await findUidByCustomerId(customerId);
        }

        if (!uid) {
          console.error("[webhook] invoice.payment_failed: could not resolve uid");
          break;
        }

        const userSnap = await adminDb.doc(`users/${uid}`).get();
        if (!userSnap.exists) break;

        const user     = userSnap.data() as { name: string; email: string };
        const amount   = stripeInvoice.amount_due;
        const currency = stripeInvoice.currency;

        await sendPaymentFailedEmail(user, amount, currency);
        console.log(`[webhook] payment-failed email sent to uid=${uid}`);
        break;
      }

      // ── Client pays a payment link → mark invoice paid + log fee ────────

      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;

        const invoiceId = pi.metadata?.invoiceId;
        const uid       = pi.metadata?.uid;

        // Only handle payment intents created by our invoice payment links
        // (they carry both fields). Subscription PIs won't have these.
        if (!invoiceId || !uid) break;

        const [invoiceSnap, userSnap] = await Promise.all([
          adminDb.doc(`users/${uid}/invoices/${invoiceId}`).get(),
          adminDb.doc(`users/${uid}`).get(),
        ]);

        if (!invoiceSnap.exists || !userSnap.exists) {
          console.error(`[webhook] payment_intent.succeeded: missing doc uid=${uid} inv=${invoiceId}`);
          break;
        }

        const invoiceData = invoiceSnap.data() as { number: string; status: string };
        const userData    = userSnap.data() as { name: string; email: string };

        // Idempotency guard — Stripe can deliver events more than once
        if (invoiceData.status === "paid") {
          console.log(`[webhook] payment_intent.succeeded: invoice already paid, skipping uid=${uid} inv=${invoiceId}`);
          break;
        }

        const amountReceived = pi.amount_received;           // cents
        const currency       = pi.currency;
        const fee            = Math.round(amountReceived * 0.005); // 0.5% in cents

        // Run all three writes in parallel — Firestore writes are independent
        await Promise.all([
          // 1. Mark invoice as paid
          adminDb.doc(`users/${uid}/invoices/${invoiceId}`).update({
            status: "paid",
            paidAt: FieldValue.serverTimestamp(),
          }),

          // 2. Log platform fee (tracked for all plans; enforced for Pro later)
          adminDb.collection("fees").add({
            uid,
            invoiceId,
            amount:      amountReceived,    // raw cents
            fee,                            // 0.5% in cents
            currency,
            collectedAt: FieldValue.serverTimestamp(),
          }),

          // 3. Send confirmation email to invoice owner
          sendInvoicePaidEmail(
            userData,
            invoiceData.number,
            amountReceived,
            currency,
            invoiceId,
          ),
        ]);

        console.log(
          `[webhook] payment_intent.succeeded: uid=${uid} inv=${invoiceId} ` +
          `amount=${amountReceived} fee=${fee} currency=${currency}`,
        );
        break;
      }

      default:
        // Unhandled event — acknowledged but ignored
        break;
    }
  } catch (err) {
    // Log handler errors but return 200 so Stripe doesn't keep retrying
    console.error(`[webhook] handler error for ${event.type}:`, err);
  }

  return NextResponse.json({ received: true });
}
