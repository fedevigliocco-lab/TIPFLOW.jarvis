import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { recordSale, saleFromSession, verifyStripeSignature } from "@/lib/mercato";
import { getSettings } from "@/lib/qr";

export const dynamic = "force-dynamic";

// Webhook di Stripe: ogni pagamento completato da un Payment Link diventa una vendita in Test mercato
// (e l'email di chi compra finisce tra le email raccolte). Serve STRIPE_WEBHOOK_SECRET su Vercel (whsec_...).
export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ ok: false, error: "STRIPE_WEBHOOK_SECRET mancante" }, { status: 503 });
  const payload = await request.text();
  if (!(await verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret))) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const event = JSON.parse(payload) as { type?: string; data?: { object?: Record<string, unknown> } };
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const db = await getDb();
    const price = Math.round((Number((await getSettings(db)).prezzo.replace(",", ".")) || 18.9) * 100);
    const sale = saleFromSession(event.data?.object ?? {}, price);
    if (sale) await recordSale(db, sale);
  }
  return NextResponse.json({ received: true });
}
