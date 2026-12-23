import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { notifyOwner } from "@/lib/avvisi";
import { euro } from "@/lib/format";
import { recordSale, SALE_TASK, saleFromSession, shipTo, verifyStripeSignature } from "@/lib/mercato";
import { createTask } from "@/lib/repo";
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
    const session = event.data?.object ?? {};
    const sale = saleFromSession(session, price);
    // Una vendita nuova diventa subito una cosa da spedire in Oggi, con l'indirizzo, e un avviso a fede.
    if (sale && (await recordSale(db, sale))) {
      const to = shipTo(session) ?? "indirizzo nella dashboard di Stripe";
      const total = sale.currency === "chf" ? `CHF ${(sale.amount_cents / 100).toFixed(2)}` : euro(sale.amount_cents);
      const breve = `Pagato su Stripe: ${sale.bags} ${sale.bags === 1 ? "busta" : "buste"} (${total}). Spedisci a ${to}.`;
      await createTask(db, {
        agentId: "assistenza-ordini",
        runId: null,
        kind: SALE_TASK,
        title: `Vendita Stripe da spedire: ${sale.bags} buste`,
        body: [breve, sale.email ? `Email: ${sale.email}` : null, sale.codice ? `Codice regalo: ${sale.codice}` : null].filter(Boolean).join("\n\n"),
        payload: { stripeId: sale.stripe_id, email: sale.email },
        breve,
      });
      await notifyOwner(breve, "/jarvis");
    }
  }
  return NextResponse.json({ received: true });
}
