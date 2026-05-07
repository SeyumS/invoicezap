import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// ── Singleton init ────────────────────────────────────────────────────────────
// firebase-admin v13 uses modular imports. We guard against re-initialisation
// because Next.js hot-reload runs this module multiple times in dev.

function buildCredential() {
  // Prefer an explicit service account JSON env var (base64 or raw JSON string).
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (raw) {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    return cert(JSON.parse(json));
  }

  // Fall back to individual env vars (useful for platforms like Vercel/Railway
  // that don't support multi-line secrets easily).
  const projectId  = process.env.FIREBASE_ADMIN_PROJECT_ID  ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey  = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin: set FIREBASE_SERVICE_ACCOUNT_KEY or " +
      "FIREBASE_ADMIN_PROJECT_ID + FIREBASE_ADMIN_CLIENT_EMAIL + FIREBASE_ADMIN_PRIVATE_KEY",
    );
  }

  return cert({ projectId, clientEmail, privateKey });
}

const app = getApps().length ? getApp() : initializeApp({ credential: buildCredential() });

export const adminAuth = getAuth(app);
export const adminDb   = getFirestore(app);
