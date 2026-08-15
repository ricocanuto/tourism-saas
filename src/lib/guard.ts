import { redirect } from "next/navigation";
import { requireSession } from "./tenant";
import { db } from "@/db/client";
import { companies } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function requirePageSession() {
  try {
    const session = await requireSession();
    const [company] = await db.select().from(companies).where(eq(companies.id, session.companyId));
    if (!company) redirect("/login");
    return { session, company };
  } catch {
    redirect("/login");
  }
}
