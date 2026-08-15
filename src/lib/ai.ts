/**
 * ============================================================================
 * AI LAYER
 * ----------------------------------------------------------------------------
 * The model's job is narrow and well-defined:
 *   1. classify the customer's intent
 *   2. extract structured data from free text (service, date, people count)
 *   3. translate / draft a natural reply in the customer's language
 *
 * The model NEVER: checks real availability, calculates price, writes to the
 * database, or decides a reservation is "confirmed". Those are done by
 * src/lib/booking.ts using the structured output below. This file just talks;
 * booking.ts decides.
 *
 * Wire your OpenAI key into OPENAI_API_KEY (see .env.example) to go live.
 * Until then, classifyMessage() falls back to a small deterministic
 * heuristic so the whole pipeline is runnable and testable with no key.
 * ============================================================================
 */

export type Intent =
  | "check_availability"
  | "request_booking"
  | "confirm_booking"
  | "cancel_booking"
  | "faq"
  | "greeting"
  | "human_handoff"
  | "other";

export type ExtractedEntities = {
  serviceHint?: string; // free-text guess at which service, e.g. "buggy", "boat"
  numberOfPeople?: number;
  dateHint?: string; // "amanhã", "next saturday", "2026-08-20" — normalize downstream
};

export type ClassificationResult = {
  intent: Intent;
  entities: ExtractedEntities;
  language: string; // BCP-47, e.g. "pt-BR", "en-US", "es-ES"
};

const SYSTEM_PROMPT = (companyContext: string, servicePersona: string) => `
You are the WhatsApp booking assistant for a tourism operator.
Company context:
${companyContext}

Persona / script for the service currently under discussion:
${servicePersona}

Rules:
- Detect the customer's language and always reply in that language.
- Extract intent + entities as strict JSON matching the given schema.
- Never state a price, a confirmed date, or a confirmed booking yourself —
  those come from the booking engine result the backend gives you.
- Keep replies short, warm, and WhatsApp-appropriate.
`;

export async function classifyMessage(
  text: string,
  companyContext: string,
  servicePersona: string
): Promise<ClassificationResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return heuristicClassify(text);
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT(companyContext, servicePersona) },
        {
          role: "user",
          content: `Classify this message and return JSON only, matching:
{"intent": "check_availability|request_booking|confirm_booking|cancel_booking|faq|greeting|human_handoff|other",
 "entities": {"serviceHint": string|null, "numberOfPeople": number|null, "dateHint": string|null},
 "language": "BCP-47 code"}

Message: """${text}"""`,
        },
      ],
    }),
  });

  const data = await res.json();
  const parsed = JSON.parse(data.choices[0].message.content);
  return parsed as ClassificationResult;
}

/** Zero-dependency fallback so the pipeline works without an API key. */
function heuristicClassify(text: string): ClassificationResult {
  const t = text.toLowerCase();
  let intent: Intent = "other";
  if (/\b(oi|olá|ola|hello|hi|hey)\b/.test(t)) intent = "greeting";
  if (/(disponibilidade|horário|hora|available|availability|slot)/.test(t)) intent = "check_availability";
  if (/(reservar|agendar|book|marcar|quero ir)/.test(t)) intent = "request_booking";
  if (/(confirmo|confirmar|confirm|pago|paguei)/.test(t)) intent = "confirm_booking";
  if (/(cancelar|cancel)/.test(t)) intent = "cancel_booking";
  if (/(atendente|humano|human|falar com alguém)/.test(t)) intent = "human_handoff";

  const peopleMatch = t.match(/(\d+)\s*(pessoas|pax|people)/);
  const serviceMatch = /buggy/.test(t) ? "buggy" : /barco|boat/.test(t) ? "boat" : undefined;

  const language = /[a-z]/.test(t) && /(the|book|available|hello)/.test(t) ? "en-US" : "pt-BR";

  return {
    intent,
    entities: {
      serviceHint: serviceMatch,
      numberOfPeople: peopleMatch ? Number(peopleMatch[1]) : undefined,
      dateHint: undefined,
    },
    language,
  };
}

/**
 * Drafts the outbound reply text. `facts` is backend-computed ground truth
 * (real slots, real price) — the model is only asked to phrase it naturally
 * and in the right language, not to invent any of it.
 */
export async function draftReply(params: {
  language: string;
  intent: Intent;
  facts: Record<string, unknown>;
  servicePersona: string;
}): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return heuristicReply(params);
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Write a short, warm WhatsApp reply in ${params.language}. Persona: ${params.servicePersona}. Use ONLY the facts given, never invent prices or dates.`,
        },
        { role: "user", content: JSON.stringify(params.facts) },
      ],
    }),
  });
  const data = await res.json();
  return data.choices[0].message.content as string;
}

function heuristicReply(params: { language: string; intent: Intent; facts: Record<string, unknown> }): string {
  const { intent, facts } = params;
  if (intent === "check_availability" && Array.isArray(facts.options)) {
    const opts = facts.options as { date: string; time: string; remaining: number }[];
    if (opts.length === 0) return "No momento não temos horários disponíveis nessa data. Posso sugerir outra data?";
    const list = opts.map((o) => `• ${o.date} às ${o.time} (${o.remaining} vagas)`).join("\n");
    return `Temos estes horários disponíveis:\n${list}\nQual prefere?`;
  }
  if (intent === "request_booking" && facts.priceCents) {
    const price = (Number(facts.priceCents) / 100).toFixed(2);
    const deposit = (Number(facts.depositCents) / 100).toFixed(2);
    return `Perfeito! O valor total é R$ ${price}, com sinal de R$ ${deposit} para confirmar a reserva via Pix. Assim que o sinal for identificado, sua vaga é garantida ✅`;
  }
  if (intent === "confirm_booking") return "Reserva confirmada! Vou te enviar a localização, fotos do passeio e o PDF com todas as informações. 🎉";
  if (intent === "human_handoff") return "Claro, já vou chamar um de nossos atendentes para te ajudar por aqui.";
  return "Oi! Como posso te ajudar com nossos passeios hoje?";
}
