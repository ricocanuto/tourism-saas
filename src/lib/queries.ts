import { db } from "@/db/client";
import {
  leads,
  reservations,
  conversations,
  messages,
  availabilitySlots,
  services,
  drivers,
} from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";

function today() {
  return new Date().toISOString().slice(0, 10);
}

export async function getDashboardStats(companyId: string) {
  const allLeads = await db.select().from(leads).where(eq(leads.companyId, companyId));
  const allReservations = await db.select().from(reservations).where(eq(reservations.companyId, companyId));

  const t = today();
  const leadsToday = allLeads.filter((l) => (l.createdAt || "").slice(0, 10) === t).length;
  const confirmedBookings = allReservations.filter((r) => r.status === "confirmed").length;
  const depositPending = allReservations.filter((r) => r.status === "pending_deposit").length;
  const dailyRevenueCents = allReservations
    .filter((r) => r.status === "confirmed" && (r.createdAt || "").slice(0, 10) === t)
    .reduce((sum, r) => sum + r.priceCents, 0);

  // all-time confirmed revenue too, useful context on the card
  const totalRevenueCents = allReservations
    .filter((r) => r.status === "confirmed")
    .reduce((sum, r) => sum + r.priceCents, 0);

  const conversionRate =
    allLeads.length > 0 ? Math.round((confirmedBookings / allLeads.length) * 100) : 0;

  return { leadsToday, confirmedBookings, depositPending, dailyRevenueCents, totalRevenueCents, conversionRate };
}

export async function getConversationsBoard(companyId: string) {
  const rows = await db
    .select()
    .from(conversations)
    .leftJoin(leads, eq(conversations.leadId, leads.id))
    .where(eq(conversations.companyId, companyId))
    .orderBy(desc(conversations.lastMessageAt));

  const withLastMessage = await Promise.all(
    rows.map(async (row) => {
      const [lastMsg] = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, row.conversations.id))
        .orderBy(desc(messages.createdAt))
        .limit(1);
      return {
        conversationId: row.conversations.id,
        leadName: row.leads?.name || "Sem nome",
        phone: row.leads?.phone || "",
        origin: row.leads?.origin || "whatsapp",
        channel: row.conversations.channel,
        status: row.conversations.status,
        lastMessage: lastMsg?.body ?? "",
        lastMessageAt: row.conversations.lastMessageAt,
      };
    })
  );

  return withLastMessage;
}

export async function getCalendarData(companyId: string, fromDate?: string) {
  const from = fromDate ?? today();
  const slots = await db
    .select()
    .from(availabilitySlots)
    .where(and(eq(availabilitySlots.companyId, companyId)));

  const serviceList = await db.select().from(services).where(eq(services.companyId, companyId));
  const driverList = await db.select().from(drivers).where(eq(drivers.companyId, companyId));

  const serviceMap = Object.fromEntries(serviceList.map((s) => [s.id, s.name]));
  const driverMap = Object.fromEntries(driverList.map((d) => [d.id, d.name]));

  return slots
    .filter((s) => s.date >= from)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .map((s) => ({
      id: s.id,
      date: s.date,
      time: s.time,
      service: serviceMap[s.serviceId] ?? "—",
      capacity: s.capacity,
      booked: s.bookedCount,
      driver: s.driverId ? driverMap[s.driverId] ?? "—" : "—",
      full: s.bookedCount >= s.capacity,
    }));
}

export async function getServices(companyId: string) {
  return db.select().from(services).where(eq(services.companyId, companyId));
}
