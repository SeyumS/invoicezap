import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Client, ClientDoc } from "@/types";

const clientsRef = (uid: string) =>
  collection(db, "users", uid, "clients");

export async function getClients(uid: string): Promise<ClientDoc[]> {
  const q = query(clientsRef(uid), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Client) }));
}

export async function getClient(
  uid: string,
  clientId: string
): Promise<ClientDoc | null> {
  const snap = await getDoc(doc(db, "users", uid, "clients", clientId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Client) };
}

export async function createClient(
  uid: string,
  data: Omit<Client, "createdAt" | "invoiceCount">
): Promise<string> {
  const ref = await addDoc(clientsRef(uid), {
    ...data,
    invoiceCount: 0,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateClient(
  uid: string,
  clientId: string,
  data: Partial<Omit<Client, "createdAt" | "invoiceCount">>
): Promise<void> {
  await updateDoc(doc(db, "users", uid, "clients", clientId), data);
}

export async function deleteClient(
  uid: string,
  clientId: string
): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "clients", clientId));
}
