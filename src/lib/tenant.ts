import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "dev-only-secret-change-me";

export type SessionPayload = {
  userId: string;
  companyId: string;
  email: string;
  name: string;
};

/**
 * Every server action / API route that touches business data must call this
 * first and use the returned companyId in its WHERE clause. There is no
 * global "get all reservations" query anywhere in this codebase on purpose —
 * that is what keeps company A from ever seeing company B's leads.
 */
export async function requireSession(): Promise<SessionPayload> {
  const jar = await cookies();
  const token = jar.get("session")?.value;
  if (!token) throw new Error("UNAUTHENTICATED");
  try {
    return jwt.verify(token, JWT_SECRET) as SessionPayload;
  } catch {
    throw new Error("UNAUTHENTICATED");
  }
}

export function signSession(payload: SessionPayload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}
