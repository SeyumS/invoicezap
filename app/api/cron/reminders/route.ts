import { NextRequest, NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { sendReminderEmail } from "@/lib/resend";
import type { Invoice, Reminder } from "@/types";

// ── Auth guard ────────────────────────────────────────────────────────────────

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // refuse all requests if env var is missing
  return (
    req.headers.get("x-cron-secret") === secret ||
    // Vercel also forwards the Authorization header for cron jobs in some setups
    req.headers.get("authorization") === `Bearer ${secret}`
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

interface ReminderResult {
  reminderId: string;
  invoiceId: string;
  uid: string;
  status: "sent" | "skipped" | "error";
  reason?: string;
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now     = new Date();
  const nowTs   = Timestamp.fromDate(now);
  const results: ReminderResult[] = [];

  // ── 1. Query all due, unsent reminders across all users ───────────────────

  const remindersSnap = await adminDb
    .collectionGroup("reminders")
    .where("sent", "==", false)
    .where("scheduledFor", "<=", nowTs)
    .get();

  if (remindersSnap.empty) {
    return NextResponse.json({ processed: 0, sent: 0, skipped: 0, errors: 0, results: [] });
  }

  // ── 2. Process each reminder ──────────────────────────────────────────────

  await Promise.all(
    remindersSnap.docs.map(async (reminderDoc) => {
      const reminder = reminderDoc.data() as Reminder;

      // Extract uid from the Firestore path: users/{uid}/reminders/{reminderId}
      const pathSegments = reminderDoc.ref.path.split("/");
      const uid          = pathSegments[1];
      const reminderId   = reminderDoc.id;

      const result: ReminderResult = {
        reminderId,
        invoiceId: reminder.invoiceId,
        uid,
        status: "skipped",
      };
      results.push(result);

      try {
        // ── 3a. Fetch the parent invoice ────────────────────────────────────

        const invoiceRef  = adminDb.doc(`users/${uid}/invoices/${reminder.invoiceId}`);
        const userRef     = adminDb.doc(`users/${uid}`);

        const [invoiceSnap, userSnap] = await Promise.all([
          invoiceRef.get(),
          userRef.get(),
        ]);

        if (!invoiceSnap.exists || !userSnap.exists) {
          result.reason = "Invoice or user document not found";
          // Mark sent so we don't retry a ghost reference forever
          await reminderDoc.ref.update({ sent: true });
          return;
        }

        const invoice = invoiceSnap.data() as Invoice;
        const user    = userSnap.data() as { name: string; email: string };

        // ── 3b. Skip if already paid ────────────────────────────────────────

        if (invoice.status === "paid") {
          result.reason = "Invoice already paid";
          await reminderDoc.ref.update({ sent: true });
          return;
        }

        // ── 3c. Calculate daysOverdue ───────────────────────────────────────

        const dueDate     = (invoice.dueDate as Timestamp).toDate();
        const daysOverdue = daysBetween(dueDate, now);

        // Don't send a reminder if the due date hasn't passed yet
        // (can happen if the cron fires early or a reminder was scheduled wrong)
        if (daysOverdue < 0) {
          result.reason = "Due date not yet reached";
          return;
        }

        // ── 3d. Build a payment link ────────────────────────────────────────
        // Re-use the saved payment link if present; fall back to the invoice
        // detail page URL so the client always has something to click.
        const paymentLink =
          invoice.paymentLink ??
          `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/invoices/${reminder.invoiceId}`;

        // ── 3e. Send the reminder email ─────────────────────────────────────

        const invoiceDoc = { id: reminder.invoiceId, ...invoice };
        const sender     = { name: user.name, email: user.email };

        const { error: emailError } = await sendReminderEmail(
          invoice.clientEmail,
          invoiceDoc,
          sender,
          paymentLink,
          daysOverdue,
        );

        if (emailError) {
          result.status = "error";
          result.reason = `Email failed: ${emailError}`;
          return;
        }

        // ── 3f. Mark reminder as sent ───────────────────────────────────────

        await reminderDoc.ref.update({
          sent:   true,
          sentAt: FieldValue.serverTimestamp(),
        });

        // ── 3g. Update invoice to "overdue" if past due date ─────────────────
        // Only flip draft → overdue or sent → overdue; don't touch "paid".

        if (daysOverdue > 0 && invoice.status !== "overdue") {
          await invoiceRef.update({ status: "overdue" });
        }

        result.status = "sent";
      } catch (err) {
        result.status = "error";
        result.reason = err instanceof Error ? err.message : "Unknown error";
      }
    }),
  );

  // ── 3. Summarise ──────────────────────────────────────────────────────────

  const sent    = results.filter((r) => r.status === "sent").length;
  const skipped = results.filter((r) => r.status === "skipped").length;
  const errors  = results.filter((r) => r.status === "error").length;

  console.log(`[cron/reminders] processed=${results.length} sent=${sent} skipped=${skipped} errors=${errors}`);

  return NextResponse.json({
    processed: results.length,
    sent,
    skipped,
    errors,
    results,
  });
}
