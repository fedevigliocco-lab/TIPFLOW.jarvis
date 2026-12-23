import { publicOrigin } from "./qr";
import { getDb } from "./db";
import { sendTelegram, telegramToken } from "./telegram";
import { notifyOwnerWhatsapp, whatsappConfigured } from "./whatsapp";

// Gli avvisi a fede quando un cliente ha bisogno di lui o arriva un ordine.
// Arrivano sempre in Jarvis (Oggi > I tuoi da fare). In più, se configurati:
// - email con Resend (gratis fino a 3.000 al mese): variabili su Vercel RESEND_API_KEY e AVVISI_EMAIL (l'email di fede).
//   Senza dominio verificato su Resend il mittente è onboarding@resend.dev, che può scrivere solo all'email dell'account Resend:
//   per gli avvisi a fede basta. AVVISI_DA cambia il mittente (es. "Jarvis <avvisi@tipflowfilters.com>") dopo aver verificato il dominio.
// - Telegram, se c'è TELEGRAM_BOT_TOKEN e fede ha collegato la sua chat (Impostazioni > Avvisi sul telefono).
// - WhatsApp, quando il numero Tipflow sarà collegato (WHATSAPP_TITOLARE).

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.AVVISI_EMAIL?.trim());
}

export async function sendOwnerEmail(subject: string, text: string): Promise<{ ok: boolean; error?: string }> {
  if (!emailConfigured()) return { ok: false, error: "Email per gli avvisi non impostata." };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.AVVISI_DA?.trim() || "Jarvis TIPFLOW <onboarding@resend.dev>",
      to: process.env.AVVISI_EMAIL!.split(",").map((e) => e.trim()).filter(Boolean),
      subject: subject.slice(0, 200),
      text,
    }),
  });
  if (res.ok) return { ok: true };
  return { ok: false, error: `Resend ha risposto ${res.status}: ${(await res.text()).slice(0, 300)}` };
}

// path: la pagina di Jarvis da aprire (es. "/clienti?tel=..."), messa in fondo all'email come link.
export async function notifyOwner(text: string, path = "/clienti"): Promise<void> {
  const origin = publicOrigin(process.env.JARVIS_PUBLIC_URL) ?? "https://tipflowfilters.com";
  const jobs: Promise<unknown>[] = [];
  if (emailConfigured()) jobs.push(sendOwnerEmail(`TIPFLOW · ${text.split(/[.:]/)[0]}`, `${text}\n\nApri Jarvis: ${origin}${path}`));
  if (whatsappConfigured()) jobs.push(notifyOwnerWhatsapp(text));
  // Telegram: l'avviso arriva sul telefono con il pulsante "Apri Jarvis".
  if (telegramToken()) jobs.push(getDb().then((db) => sendTelegram(db, text, `${origin}${path}`)));
  // Un avviso che non parte non deve bloccare la risposta al cliente: il compito in Jarvis c'è comunque.
  await Promise.allSettled(jobs);
}
