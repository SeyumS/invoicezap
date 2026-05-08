import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

// ── Stripe singleton ──────────────────────────────────────────────────────────

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");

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

  // Fetch user so we can pre-fill the email and reuse an existing customer ID
  const userRef = adminDb.doc(`users/${uid}`);
  let userSnap = await userRef.get();

  if (!userSnap.exists) {
    const firebaseUser = await adminAuth.getUser(uid);
    await userRef.set({
      name: firebaseUser.displayName ?? "",
      email: firebaseUser.email ?? "",
      plan: "free",
      invoiceCount: 0,
      stripeCustomerId: null,
      createdAt: new Date(),
    });
    userSnap = await userRef.get();
  }

  const userData = userSnap.data() as {
    email: string;
    name: string;
    plan: string;
    stripeCustomerId: string | null;
  };

  if (userData.plan === "pro") {
    return NextResponse.json({ error: "Already on Pro plan" }, { status: 400 });
  }

  const priceId = process.env.STRIPE_PRICE_ID;
  if (!priceId) {
    return NextResponse.json({ error: "Stripe price not configured" }, { status: 500 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      // Reuse existing Stripe customer when possible to preserve billing history
      ...(userData.stripeCustomerId
        ? { customer: userData.stripeCustomerId }
        : { customer_email: userData.email }
      ),
      metadata: { uid },
      subscription_data: { metadata: { uid } },
      success_url: `${appUrl}/dashboard?upgrade=success`,
      cancel_url:  `${appUrl}/dashboard/upgrade?upgrade=cancelled`,
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Stripe error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
