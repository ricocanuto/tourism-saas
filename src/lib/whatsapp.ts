/**
 * Thin wrapper around the WhatsApp Cloud API (Meta Graph API).
 * Requires WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID in env to actually
 * send. Calls are logged either way so the pipeline is testable offline.
 */

const GRAPH_VERSION = "v20.0";

async function send(phoneNumberId: string, payload: Record<string, unknown>) {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) {
    console.log("[whatsapp:mock-send]", JSON.stringify(payload));
    return { mocked: true };
  }
  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function sendText(phoneNumberId: string, to: string, body: string) {
  return send(phoneNumberId, { messaging_product: "whatsapp", to, type: "text", text: { body } });
}

export async function sendLocation(
  phoneNumberId: string,
  to: string,
  loc: { lat: number; lng: number; name: string; address: string }
) {
  return send(phoneNumberId, {
    messaging_product: "whatsapp",
    to,
    type: "location",
    location: { latitude: loc.lat, longitude: loc.lng, name: loc.name, address: loc.address },
  });
}

export async function sendImage(phoneNumberId: string, to: string, link: string, caption?: string) {
  return send(phoneNumberId, { messaging_product: "whatsapp", to, type: "image", image: { link, caption } });
}

export async function sendDocument(phoneNumberId: string, to: string, link: string, filename: string) {
  return send(phoneNumberId, {
    messaging_product: "whatsapp",
    to,
    type: "document",
    document: { link, filename },
  });
}
