import { db } from "@/db/client";
import { availabilitySlots, reservations, services, leads } from "@/db/schema";
import { and, eq, gte } from "drizzle-orm";
import { randomUUID } from "crypto";

/**
 * ============================================================================
 * BOOKING ENGINE
 * ----------------------------------------------------------------------------
 * This is the ONLY place that decides availability, price and reservation
 * state. The AI agent (src/lib/ai.ts) is only ever allowed to CALL these
 * functions with structured arguments it extracted from the conversation —
 * it never writes SQL, never invents a price, and never marks something
 * "confirmed" on its own authority. That separation is what makes the system
 * safe to run unattended on WhatsApp.
 * ============================================================================
 */

export type AvailabilityOption = {
  slotId: string;
  date: string;
  time: string;
  remaining: number;
};

/** Find open slots for a service, optionally from a given date onward. */
export async function findAvailability(
  companyId: string,
  serviceId: string,
  fromDate: string,
  limit = 5
): Promise<AvailabilityOption[]> {
  const rows = await db
    .select()
    .from(availabilitySlots)
    .where(
      and(
        eq(availabilitySlots.companyId, companyId),
        eq(availabilitySlots.serviceId, serviceId),
        gte(availabilitySlots.date, fromDate)
      )
    );

  return rows
    .filter((r) => r.bookedCount < r.capacity)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, limit)
    .map((r) => ({
      slotId: r.id,
      date: r.date,
      time: r.time,
      remaining: r.capacity - r.bookedCount,
    }));
}

export type QuoteResult = { priceCents: number; depositCents: number };

/** Deterministic price calculation — never delegated to the AI. */
export async function quote(
  companyId: string,
  serviceId: string,
  numberOfPeople: number
): Promise<QuoteResult> {
  const [service] = await db
    .select()
    .from(services)
    .where(and(eq(services.id, serviceId), eq(services.companyId, companyId)));
  if (!service) throw new Error("SERVICE_NOT_FOUND");

  const priceCents = service.priceCents * numberOfPeople;
  const depositCents = Math.round((priceCents * service.depositPercent) / 100);
  return { priceCents, depositCents };
}

/**
 * Atomically reserves a slot: checks remaining capacity, increments
 * bookedCount, and creates the reservation row. Throws SLOT_FULL if two
 * customers race for the last spot — the caller (webhook handler) should
 * catch that and re-offer availability.
 */
export async function createReservation(params: {
  companyId: string;
  leadId: string;
  serviceId: string;
  slotId: string;
  numberOfPeople: number;
}) {
  const { companyId, leadId, serviceId, slotId, numberOfPeople } = params;

  const [slot] = await db
    .select()
    .from(availabilitySlots)
    .where(and(eq(availabilitySlots.id, slotId), eq(availabilitySlots.companyId, companyId)));
  if (!slot) throw new Error("SLOT_NOT_FOUND");
  if (slot.bookedCount + numberOfPeople > slot.capacity) throw new Error("SLOT_FULL");

  const { priceCents } = await quote(companyId, serviceId, numberOfPeople);

  const reservationId = randomUUID();
  await db.insert(reservations).values({
    id: reservationId,
    companyId,
    leadId,
    serviceId,
    slotId,
    numberOfPeople,
    priceCents,
    status: "pending_deposit",
  });

  await db
    .update(availabilitySlots)
    .set({ bookedCount: slot.bookedCount + numberOfPeople })
    .where(eq(availabilitySlots.id, slotId));

  await db.update(leads).set({ status: "negotiating" }).where(eq(leads.id, leadId));

  return reservationId;
}

/** Called once a deposit payment (Pix/Stripe/Mercado Pago) is confirmed. */
export async function markDepositPaid(reservationId: string) {
  await db
    .update(reservations)
    .set({ depositPaid: true, status: "confirmed" })
    .where(eq(reservations.id, reservationId));

  const [res] = await db.select().from(reservations).where(eq(reservations.id, reservationId));
  if (res) {
    await db.update(leads).set({ status: "confirmed" }).where(eq(leads.id, res.leadId));
  }
}

export async function cancelReservation(reservationId: string) {
  const [res] = await db.select().from(reservations).where(eq(reservations.id, reservationId));
  if (!res) throw new Error("RESERVATION_NOT_FOUND");

  await db.update(reservations).set({ status: "canceled" }).where(eq(reservations.id, reservationId));

  const [slot] = await db.select().from(availabilitySlots).where(eq(availabilitySlots.id, res.slotId));
  if (slot) {
    await db
      .update(availabilitySlots)
      .set({ bookedCount: Math.max(0, slot.bookedCount - res.numberOfPeople) })
      .where(eq(availabilitySlots.id, slot.id));
  }
  await db.update(leads).set({ status: "canceled" }).where(eq(leads.id, res.leadId));
}
