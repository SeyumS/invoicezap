"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import type { User } from "firebase/auth";
import { onAuthStateChanged, getGoogleRedirectResult } from "@/lib/auth";
import { db } from "@/lib/firebase";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
});

async function ensureUserDoc(uid: string, name: string, email: string) {
  await setDoc(
    doc(db, "users", uid),
    { name, email, plan: "free", invoiceCount: 0, stripeCustomerId: null, createdAt: serverTimestamp() },
    { merge: true },
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Handle Google redirect result — runs once after returning from Google OAuth
    getGoogleRedirectResult().then((result) => {
      if (result?.user) {
        const { uid, displayName, email } = result.user;
        ensureUserDoc(uid, displayName ?? "", email ?? "").catch(() => {});
      }
    }).catch(() => {});

    return onAuthStateChanged((u) => {
      if (u) {
        document.cookie = "__session=1; path=/; max-age=86400; SameSite=Lax";
      } else {
        document.cookie = "__session=; path=/; max-age=0";
      }
      setUser(u);
      setLoading(false);
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
