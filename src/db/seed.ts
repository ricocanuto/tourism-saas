import { db, sqlite } from "./client";
import {
  companies,
  users,
  services,
  drivers,
  availabilitySlots,
  leads,
  conversations,
  messages,
  reservations,
  followUps,
} from "./schema";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

function id() {
  return randomUUID();
}

function todayPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function main() {
  console.log("Seeding database...");

  const companyId = id();
  await db.insert(companies).values({
    id: companyId,
    name: "Duna Tour Passeios",
    slug: "duna-tour",
    whatsappNumber: "+5588999990000",
    whatsappPhoneNumberId: "DEMO_PHONE_ID",
    instagramHandle: "@dunatour",
    pixKey: "dunatour@pix.com.br",
    plan: "professional",
    defaultLanguage: "pt-BR",
    timezone: "America/Fortaleza",
  });

  const userId = id();
  await db.insert(users).values({
    id: userId,
    companyId,
    name: "Marina Duna",
    email: "demo@dunatour.com.br",
    passwordHash: await bcrypt.hash("demo1234", 10),
    role: "owner",
  });

  const buggyId = id();
  const boatId = id();
  await db.insert(services).values([
    {
      id: buggyId,
      companyId,
      name: "Passeio de Buggy nas Dunas",
      description: "Passeio radical pelas dunas com paradas em lagoas.",
      durationMinutes: 180,
      capacityPerSlot: 6,
      priceCents: 25000,
      depositPercent: 30,
      aiPersona:
        "Fale com empolgação sobre aventura e adrenalina. Sempre mencione o uso de protetor solar e roupas leves.",
      meetingPoint: "Barraca Duna Tour, Praia de Jericoacoara",
      photos: JSON.stringify([
        "https://images.example.com/buggy-1.jpg",
        "https://images.example.com/buggy-2.jpg",
      ]),
      pdfUrl: "https://files.example.com/buggy-tour-info.pdf",
      active: true,
    },
    {
      id: boatId,
      companyId,
      name: "Passeio de Barco ao Pôr do Sol",
      description: "Passeio tranquilo de barco para ver o pôr do sol na baía.",
      durationMinutes: 120,
      capacityPerSlot: 12,
      priceCents: 18000,
      depositPercent: 30,
      aiPersona: "Fale de forma calma e romântica, ideal para casais. Mencione que o passeio inclui bebida de boas-vindas.",
      meetingPoint: "Píer Central",
      photos: JSON.stringify(["https://images.example.com/boat-1.jpg"]),
      pdfUrl: "https://files.example.com/boat-tour-info.pdf",
      active: true,
    },
  ]);

  const driver1 = id();
  const driver2 = id();
  await db.insert(drivers).values([
    { id: driver1, companyId, name: "Carlos Silva", phone: "+5588988887777", vehicle: "Buggy 04", active: true },
    { id: driver2, companyId, name: "Roberto Mar", phone: "+5588988886666", vehicle: "Lancha Aurora", active: true },
  ]);

  // Availability: next 5 days, two slots per day per service
  const slotRows: (typeof availabilitySlots.$inferInsert)[] = [];
  for (let day = 0; day < 5; day++) {
    const date = todayPlus(day);
    slotRows.push({
      id: id(),
      companyId,
      serviceId: buggyId,
      date,
      time: "09:00",
      capacity: 6,
      bookedCount: day === 0 ? 4 : 1,
      driverId: driver1,
    });
    slotRows.push({
      id: id(),
      companyId,
      serviceId: buggyId,
      date,
      time: "14:00",
      capacity: 6,
      bookedCount: day === 0 ? 6 : 0,
      driverId: driver1,
    });
    slotRows.push({
      id: id(),
      companyId,
      serviceId: boatId,
      date,
      time: "16:30",
      capacity: 12,
      bookedCount: day === 0 ? 8 : 2,
      driverId: driver2,
    });
  }
  await db.insert(availabilitySlots).values(slotRows);

  // Leads across the funnel
  const leadDefs = [
    { name: "Ana Paula", phone: "+5511988001122", status: "new", origin: "whatsapp", service: buggyId },
    { name: "John Miller", phone: "+14155552671", status: "negotiating", origin: "instagram", service: boatId },
    { name: "Fernanda Costa", phone: "+5521977665544", status: "confirmed", origin: "whatsapp", service: buggyId },
    { name: "Lucas Almeida", phone: "+5585966554433", status: "confirmed", origin: "google_business", service: boatId },
    { name: "Sophie Laurent", phone: "+33612345678", status: "canceled", origin: "whatsapp", service: buggyId },
    { name: "Marcos Vinicius", phone: "+5581955443322", status: "new", origin: "whatsapp", service: buggyId },
  ] as const;

  const leadIds: Record<string, string> = {};
  for (const l of leadDefs) {
    const lid = id();
    leadIds[l.name] = lid;
    await db.insert(leads).values({
      id: lid,
      companyId,
      name: l.name,
      phone: l.phone,
      origin: l.origin,
      language: l.phone.startsWith("+55") ? "pt-BR" : l.phone.startsWith("+1") ? "en-US" : "fr-FR",
      status: l.status,
      serviceInterestId: l.service,
    });

    const convId = id();
    await db.insert(conversations).values({
      id: convId,
      companyId,
      leadId: lid,
      channel: l.origin === "instagram" ? "instagram" : "whatsapp",
      status: l.status,
    });

    await db.insert(messages).values([
      {
        id: id(),
        conversationId: convId,
        direction: "inbound",
        sender: "customer",
        body: "Oi, gostaria de saber os horários disponíveis!",
      },
      {
        id: id(),
        conversationId: convId,
        direction: "outbound",
        sender: "ai_agent",
        body: "Claro! Temos horários às 09:00 e 14:00. Qual prefere?",
        aiIntent: "check_availability",
      },
    ]);
  }

  // Reservations for the confirmed leads
  const slots = await db.select().from(availabilitySlots);
  const buggySlotToday = slots.find((s) => s.serviceId === buggyId && s.date === todayPlus(0))!;
  const boatSlotToday = slots.find((s) => s.serviceId === boatId && s.date === todayPlus(0))!;

  await db.insert(reservations).values([
    {
      id: id(),
      companyId,
      leadId: leadIds["Fernanda Costa"],
      serviceId: buggyId,
      slotId: buggySlotToday.id,
      numberOfPeople: 4,
      priceCents: 25000 * 4,
      depositPaid: true,
      status: "confirmed",
    },
    {
      id: id(),
      companyId,
      leadId: leadIds["Lucas Almeida"],
      serviceId: boatId,
      slotId: boatSlotToday.id,
      numberOfPeople: 2,
      priceCents: 18000 * 2,
      depositPaid: true,
      status: "confirmed",
    },
    {
      id: id(),
      companyId,
      leadId: leadIds["John Miller"],
      serviceId: boatId,
      slotId: boatSlotToday.id,
      numberOfPeople: 2,
      priceCents: 18000 * 2,
      depositPaid: false,
      status: "pending_deposit",
    },
  ]);

  console.log("Seed complete.");
  console.log("Login: demo@dunatour.com.br / demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => sqlite.close());
