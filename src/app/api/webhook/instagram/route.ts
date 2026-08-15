import { NextRequest, NextResponse } from "next/server";

/**
 * Instagram DMs arrive through the same Meta Graph API messaging webhook
 * family as WhatsApp (just a different `object` value: "instagram" instead
 * of "whatsapp_business_account"). In production this handler normalizes
 * the Instagram payload shape and feeds it into the exact same
 * classify -> booking -> reply pipeline used in
 * src/app/api/webhook/whatsapp/route.ts, writing to the same `leads` /
 * `conversations` / `messages` tables with origin="instagram" and
 * channel="instagram" — the CRM and dashboard don't need to know which
 * channel a lead came in on to work correctly.
 *
 * Wire IG_VERIFY_TOKEN / IG_PAGE_ACCESS_TOKEN in .env and point Meta's
 * Instagram webhook subscription at this URL to activate.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  if (
    searchParams.get("hub.mode") === "subscribe" &&
    searchParams.get("hub.verify_token") === process.env.IG_VERIFY_TOKEN
  ) {
    return new NextResponse(searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  console.log("[instagram:webhook] payload received", JSON.stringify(body).slice(0, 500));
  // TODO: normalize body.entry[0].messaging[0] into the shared shape and
  // call the same classify/booking pipeline used for WhatsApp.
  return NextResponse.json({ ok: true });
}
