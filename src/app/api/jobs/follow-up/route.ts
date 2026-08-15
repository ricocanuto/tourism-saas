import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { reservations, leads, companies, followUps, availabilitySlots } from "@/db/schema";
import { eq, and, lt } from "drizzle-orm";
import { randomUUID } from "crypto";
import { sendText } from "@/lib/whatsapp";

/**
 * Intended to run on a schedule (e.g. Vercel Cron, hourly). For every
 * confirmed reservation whose slot date has passed and that hasn't had a
 * follow-up sent yet, sends "How was your experience?" and logs it.
 *
 * curl -X POST /api/jobs/follow-up  (protect with a shared secret in prod)
 */
export async function POST() {
  const today = new Date().toISOString().slice(0, 10);

  const candidates = await db
    .select()
    .from(reservations)
    .innerJoin(availabilitySlots, eq(reservations.slotId, availabilitySlots.id))
    .where(and(eq(reservations.status, "confirmed"), lt(availabilitySlots.date, today)));

  let sent = 0;
  for (const row of candidates) {
    const reservation = row.reservations;
    const slot = row.availability_slots;

    const already = await db.select().from(followUps).where(eq(followUps.reservationId, reservation.id));
    if (already.length > 0) continue;

    const [lead] = await db.select().from(leads).where(eq(leads.id, reservation.leadId));
    const [company] = await db.select().from(companies).where(eq(companies.id, reservation.companyId));
    if (!lead || !company || !company.whatsappPhoneNumberId) continue;

    await sendText(
      company.whatsappPhoneNumberId,
      lead.phone,
      `Oi! Como foi sua experiência no passeio do dia ${slot.date}? Adoraríamos saber 🙂`
    );

    await db.insert(followUps).values({
      id: randomUUID(),
      reservationId: reservation.id,
      kind: "experience_feedback",
      sentAt: new Date().toISOString(),
    });
    sent++;
  }

  return NextResponse.json({ ok: true, sent });
}
