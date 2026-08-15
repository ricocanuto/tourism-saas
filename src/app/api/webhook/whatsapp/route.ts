import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { companies, services, leads, conversations, messages } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { classifyMessage, draftReply } from "@/lib/ai";
import { findAvailability, quote, createReservation } from "@/lib/booking";
import { sendText } from "@/lib/whatsapp";

// --- Meta webhook verification (GET) ---------------------------------------
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

// --- Inbound message pipeline (POST) ----------------------------------------
// Message -> Webhook -> Backend -> Classify intent (AI) -> Execute system
// rule -> Respond to customer -> Save everything to DB.
export async function POST(req: NextRequest) {
  const body = await req.json();

  // Meta's payload shape: entry[0].changes[0].value.messages[0]
  const entry = body?.entry?.[0]?.changes?.[0]?.value;
  const inbound = entry?.messages?.[0];
  const phoneNumberId = entry?.metadata?.phone_number_id;
  if (!inbound || !phoneNumberId) return NextResponse.json({ ok: true }); // ignore status callbacks etc.

  const fromPhone: string = inbound.from;
  const text: string = inbound.text?.body ?? "";

  const [company] = await db.select().from(companies).where(eq(companies.whatsappPhoneNumberId, phoneNumberId));
  if (!company) return NextResponse.json({ error: "unknown_company" }, { status: 404 });

  // find-or-create lead + conversation, scoped to this company
  let [lead] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.companyId, company.id), eq(leads.phone, fromPhone)));
  if (!lead) {
    const id = randomUUID();
    await db.insert(leads).values({ id, companyId: company.id, phone: fromPhone, origin: "whatsapp" });
    [lead] = await db.select().from(leads).where(eq(leads.id, id));
  }

  let [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.companyId, company.id), eq(conversations.leadId, lead.id)));
  if (!conversation) {
    const id = randomUUID();
    await db.insert(conversations).values({ id, companyId: company.id, leadId: lead.id, channel: "whatsapp" });
    [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
  }

  await db.insert(messages).values({
    id: randomUUID(),
    conversationId: conversation.id,
    direction: "inbound",
    sender: "customer",
    body: text,
  });

  // service persona (falls back to a generic one if the lead has no interest yet)
  const service = lead.serviceInterestId
    ? (await db.select().from(services).where(eq(services.id, lead.serviceInterestId)))[0]
    : undefined;

  const classification = await classifyMessage(
    text,
    `Company: ${company.name}. Services offered: see catalog.`,
    service?.aiPersona ?? "General welcoming tourism assistant."
  );

  // ---- BUSINESS LOGIC (never delegated to the AI) --------------------------
  let facts: Record<string, unknown> = {};

  if (classification.intent === "check_availability" || classification.intent === "request_booking") {
    const targetService =
      service ??
      (classification.entities.serviceHint
        ? (
            await db
              .select()
              .from(services)
              .where(eq(services.companyId, company.id))
          ).find((s) => s.name.toLowerCase().includes(classification.entities.serviceHint!))
        : undefined);

    if (targetService) {
      const today = new Date().toISOString().slice(0, 10);
      const options = await findAvailability(company.id, targetService.id, today);
      facts.options = options;

      if (classification.intent === "request_booking" && options[0]) {
        const people = classification.entities.numberOfPeople ?? 1;
        const q = await quote(company.id, targetService.id, people);
        facts = { ...facts, ...q, service: targetService.name };

        await createReservation({
          companyId: company.id,
          leadId: lead.id,
          serviceId: targetService.id,
          slotId: options[0].slotId,
          numberOfPeople: people,
        });
      }
    } else {
      facts.needsServiceClarification = true;
    }
  }

  if (classification.intent === "human_handoff") {
    await db.update(conversations).set({ status: "negotiating" }).where(eq(conversations.id, conversation.id));
  }

  // ---- Reply -----------------------------------------------------------
  const reply = await draftReply({
    language: classification.language,
    intent: classification.intent,
    facts,
    servicePersona: service?.aiPersona ?? "",
  });

  await sendText(phoneNumberId, fromPhone, reply);

  await db.insert(messages).values({
    id: randomUUID(),
    conversationId: conversation.id,
    direction: "outbound",
    sender: "ai_agent",
    body: reply,
    aiIntent: classification.intent,
  });

  await db
    .update(conversations)
    .set({ lastMessageAt: new Date().toISOString() })
    .where(eq(conversations.id, conversation.id));

  return NextResponse.json({ ok: true });
}
