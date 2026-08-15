import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

/**
 * MULTI-TENANT CORE
 * Every business table below carries a companyId. All queries in the app
 * MUST filter by companyId — see src/lib/tenant.ts for the guard helper.
 */

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  whatsappNumber: text("whatsapp_number"),
  whatsappPhoneNumberId: text("whatsapp_phone_number_id"), // Meta Cloud API id
  instagramHandle: text("instagram_handle"),
  instagramPageId: text("instagram_page_id"),
  googleBusinessLocationId: text("google_business_location_id"),
  googleCalendarId: text("google_calendar_id"),
  pixKey: text("pix_key"),
  plan: text("plan").notNull().default("basic"), // basic | professional | enterprise
  defaultLanguage: text("default_language").notNull().default("pt-BR"),
  timezone: text("timezone").notNull().default("America/Fortaleza"),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("owner"), // owner | manager | agent
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

/**
 * A "service" is a bookable product a company sells: Buggy Tour, Boat Tour,
 * Sunset Sailing, etc. Each service gets its own AI agent persona/prompt so
 * the WhatsApp assistant speaks with the right script, tone and knowledge
 * per product line, while sharing the same underlying booking engine.
 */
export const services = sqliteTable("services", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  durationMinutes: integer("duration_minutes").notNull().default(120),
  capacityPerSlot: integer("capacity_per_slot").notNull().default(8),
  priceCents: integer("price_cents").notNull(),
  depositPercent: integer("deposit_percent").notNull().default(30),
  aiPersona: text("ai_persona").notNull().default(""), // system-prompt fragment for this service's agent
  meetingPoint: text("meeting_point").default(""),
  photos: text("photos").notNull().default("[]"), // JSON string array of URLs
  pdfUrl: text("pdf_url"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const drivers = sqliteTable("drivers", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  phone: text("phone").default(""),
  vehicle: text("vehicle").default(""),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

/**
 * One row per bookable time slot per service. The AI agent (and the admin
 * calendar screen) reads/writes exclusively against this table — never
 * against free text — so double-booking is structurally prevented.
 */
export const availabilitySlots = sqliteTable("availability_slots", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  serviceId: text("service_id").notNull().references(() => services.id),
  date: text("date").notNull(), // YYYY-MM-DD
  time: text("time").notNull(), // HH:mm
  capacity: integer("capacity").notNull(),
  bookedCount: integer("booked_count").notNull().default(0),
  driverId: text("driver_id").references(() => drivers.id),
});

export const leads = sqliteTable("leads", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  name: text("name").notNull().default(""),
  phone: text("phone").notNull(),
  origin: text("origin").notNull().default("whatsapp"), // whatsapp | instagram | google_business | manual
  language: text("language").notNull().default("pt-BR"),
  status: text("status").notNull().default("new"), // new | negotiating | confirmed | canceled
  serviceInterestId: text("service_interest_id").references(() => services.id),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  leadId: text("lead_id").notNull().references(() => leads.id),
  channel: text("channel").notNull().default("whatsapp"), // whatsapp | instagram
  status: text("status").notNull().default("new"), // mirrors lead.status for CRM board
  lastMessageAt: text("last_message_at").notNull().default(sql`(current_timestamp)`),
});

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id),
  direction: text("direction").notNull(), // inbound | outbound
  sender: text("sender").notNull().default("customer"), // customer | ai_agent | human_agent | system
  body: text("body").notNull(),
  aiIntent: text("ai_intent"), // e.g. "check_availability", "confirm_booking", "faq"
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const reservations = sqliteTable("reservations", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  leadId: text("lead_id").notNull().references(() => leads.id),
  serviceId: text("service_id").notNull().references(() => services.id),
  slotId: text("slot_id").notNull().references(() => availabilitySlots.id),
  numberOfPeople: integer("number_of_people").notNull().default(1),
  priceCents: integer("price_cents").notNull(),
  depositPaid: integer("deposit_paid", { mode: "boolean" }).notNull().default(false),
  status: text("status").notNull().default("pending_deposit"), // pending_deposit | confirmed | canceled | completed
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const followUps = sqliteTable("follow_ups", {
  id: text("id").primaryKey(),
  reservationId: text("reservation_id").notNull().references(() => reservations.id),
  kind: text("kind").notNull().default("experience_feedback"),
  sentAt: text("sent_at"),
  response: text("response"),
});
