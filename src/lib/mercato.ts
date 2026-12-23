import type { Db } from "./db";
import { getQrCode } from "./qr";

// I numeri del Test mercato (19 dic 2026, fede): scansioni, voto medio, interazioni sul sito, vendite,
// chi ha scritto, indice di apprezzamento, email raccolte per ricontattare.

const num = (v: unknown) => (v == null ? 0 : Number(v));

export type EmailSource = "qr" | "sito" | "stripe" | "lista";

export interface SiteStats {
  people: number; // persone diverse che hanno aperto il sito
  siteOnly: number; // ...senza aver mai scansionato il QR
  fromQr: number; // ...dopo aver scansionato il QR
  buyTaps: number; // persone diverse che hanno toccato Acquista
}

export interface WriterStats {
  total: number;
  sito: number;
  whatsapp: number;
}

export interface SalesStats {
  count: number;
  bags: number;
  eur: number; // centesimi
  chf: number; // centesimi
}

export interface Apprezzamento {
  scanners: number;
  engaged: number;
}

export interface Sale {
  id: number;
  amount_cents: number;
  currency: string;
  bags: number;
  email: string | null;
  country: string | null;
  manuale: boolean;
  codice: string | null;
  created_at: string;
}

export interface EmailEntry {
  email: string;
  codice: string | null;
  fonte: EmailSource;
  lang: string;
  created_at: string;
}

export async function siteStats(db: Db): Promise<SiteStats> {
  const [r] = await db.query<Record<string, unknown>>(
    `with pagina as (select distinct visitor from visits where kind = 'pagina'),
          qr as (select distinct visitor from visits where kind = 'scansione')
     select (select count(*) from pagina) as people,
            (select count(*) from pagina where visitor not in (select visitor from qr)) as site_only,
            (select count(*) from pagina where visitor in (select visitor from qr)) as from_qr,
            (select count(distinct visitor) from visits where kind = 'acquista') as buy_taps`,
  );
  return { people: num(r.people), siteOnly: num(r.site_only), fromQr: num(r.from_qr), buyTaps: num(r.buy_taps) };
}

// Chi ti ha scritto davvero: conversazioni con almeno un messaggio del cliente.
// Senza la chat di prova e senza le prove di fede dal sito (le sue chat non hanno impronta).
export async function writerStats(db: Db): Promise<WriterStats> {
  const [r] = await db.query<Record<string, unknown>>(
    `select count(*) filter (where c.canale = 'sito') as sito,
            count(*) filter (where c.canale <> 'sito') as whatsapp
     from conversations c
     where c.phone <> 'prova'
       and (c.canale <> 'sito' or c.visitor is not null)
       and exists (select 1 from chat_messages m where m.phone = c.phone and m.author = 'cliente')`,
  );
  const sito = num(r.sito);
  const whatsapp = num(r.whatsapp);
  return { total: sito + whatsapp, sito, whatsapp };
}

export async function salesStats(db: Db): Promise<SalesStats> {
  const [r] = await db.query<Record<string, unknown>>(
    `select count(*) as n, coalesce(sum(bags), 0) as bags,
            coalesce(sum(amount_cents) filter (where currency = 'eur'), 0) as eur,
            coalesce(sum(amount_cents) filter (where currency = 'chf'), 0) as chf
     from sales`,
  );
  return { count: num(r.n), bags: num(r.bags), eur: num(r.eur), chf: num(r.chf) };
}

export async function listSales(db: Db, limit = 50): Promise<Sale[]> {
  const rows = await db.query<Sale>(
    `select id, amount_cents, currency, bags, email, country, manuale, codice, created_at from sales
     order by created_at desc, id desc limit $1`,
    [limit],
  );
  return rows.map((r) => ({ ...r, id: num(r.id), amount_cents: num(r.amount_cents), bags: num(r.bags) }));
}

// Indice di apprezzamento: di chi scansiona il QR, quanti poi fanno un passo da soli
// (aprono il sito, toccano Acquista, scrivono nella chat o lasciano l'email). Il voto non conta: è obbligatorio.
// Stima: la stessa persona si riconosce dall'impronta anonima (stessa rete e stesso telefono).
export async function apprezzamento(db: Db): Promise<Apprezzamento> {
  const [r] = await db.query<Record<string, unknown>>(
    `with qr as (select distinct visitor from visits where kind = 'scansione' and (code is null or code <> 'amico'))
     select (select count(*) from qr) as scanners,
            (select count(*) from qr where
               visitor in (select visitor from visits where kind in ('sito', 'pagina', 'acquista', 'whatsapp', 'instagram'))
               or visitor in (select visitor from conversations where visitor is not null)
               or visitor in (select visitor from emails where visitor is not null)) as engaged`,
  );
  return { scanners: num(r.scanners), engaged: num(r.engaged) };
}

export function cleanEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 200 ? email : null;
}

// Il codice regalo: TIP- e 5 lettere/cifre facili da leggere (niente 0/O, 1/I/L).
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function giftCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return `TIP-${Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("")}`;
}

// Salva un'email e le dà il suo codice regalo (5 sticker gratis). Se l'email c'è già, ridà lo stesso codice.
// null se non è un'email.
export async function saveEmail(
  db: Db,
  entry: { email: string; fonte: EmailSource; code?: string | null; visitor?: string | null; lang?: string },
): Promise<{ email: string; codice: string } | null> {
  const email = cleanEmail(entry.email);
  if (!email) return null;
  const code = entry.code && (await getQrCode(db, entry.code.toLowerCase())) ? entry.code.toLowerCase() : null;
  for (let i = 0; i < 5; i++) {
    try {
      const [r] = await db.query<{ codice: string }>(
        `insert into emails (email, fonte, code, visitor, lang, codice) values ($1, $2, $3, $4, $5, $6)
         on conflict (email) do update set codice = coalesce(emails.codice, excluded.codice)
         returning codice`,
        [email, entry.fonte, code, entry.visitor ?? null, entry.lang === "en" ? "en" : "it", giftCode()],
      );
      return { email, codice: r.codice };
    } catch (error) {
      // Codice già usato da un'altra email (rarissimo): se ne prova un altro.
      if (!/codice|unique|duplicate/i.test(String(error))) throw error;
    }
  }
  throw new Error("Codice regalo non creato");
}

// Tutte le email da ricontattare: quelle raccolte più quelle della vecchia lista d'attesa.
// Quante email hanno usato il codice regalo in un acquisto.
export async function giftsUsed(db: Db): Promise<number> {
  const [r] = await db.query<{ n: unknown }>("select count(distinct codice) as n from sales where codice in (select codice from emails)");
  return num(r?.n);
}

export async function listEmails(db: Db): Promise<EmailEntry[]> {
  return db.query<EmailEntry>(
    `select email, codice, fonte, lang, created_at from emails
     union all
     select w.contact, null, 'lista', w.lang, w.created_at from waitlist w
     where w.contact_kind = 'email' and not exists (select 1 from emails e where e.email = w.contact)
     order by created_at desc`,
  );
}

// ---- Stripe ----

// Controlla la firma del webhook (header Stripe-Signature: "t=...,v1=..."), come fa la libreria di Stripe:
// HMAC-SHA256 di "t.corpo" con il segreto whsec_..., e al massimo 5 minuti di differenza.
export async function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSec = Date.now() / 1000): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || signatures.length === 0 || Math.abs(nowSec - Number(t)) > 300) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${payload}`));
  const expected = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
  return signatures.some((s) => s.length === expected.length && timingSafeEqual(s, expected));
}

function timingSafeEqual(a: string, b: string): boolean {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

interface CheckoutSession {
  id?: string;
  amount_total?: number | null;
  currency?: string | null;
  payment_status?: string | null;
  customer_details?: { email?: string | null; name?: string | null; address?: { country?: string | null } | null } | null;
  shipping_cost?: { amount_total?: number | null } | null;
  shipping_details?: Shipping | null;
  custom_fields?: { key?: string; text?: { value?: string | null } | null }[] | null;
  collected_information?: { shipping_details?: Shipping | null } | null;
}

interface Shipping {
  name?: string | null;
  address?: { line1?: string | null; line2?: string | null; postal_code?: string | null; city?: string | null; country?: string | null } | null;
}

// Il compito "da spedire" per una vendita pagata su Stripe (in Oggi > Serve te).
export const SALE_TASK = "vendita-da-spedire";

// Nome e indirizzo di consegna in una riga, da quello che Stripe ha raccolto.
export function shipTo(s: CheckoutSession): string | null {
  const ship = s.collected_information?.shipping_details ?? s.shipping_details;
  const a = ship?.address;
  const where = [a?.line1, a?.line2, [a?.postal_code, a?.city].filter(Boolean).join(" "), a?.country].filter(Boolean).join(", ");
  const name = ship?.name ?? s.customer_details?.name ?? null;
  return [name, where].filter(Boolean).join(", ") || null;
}

// Una vendita da un checkout pagato. Le buste si ricavano dal totale senza consegna diviso il prezzo di una busta.
export function saleFromSession(s: CheckoutSession, priceCents: number) {
  if (!s.id || s.payment_status !== "paid" || s.amount_total == null) return null;
  const goods = s.amount_total - (s.shipping_cost?.amount_total ?? 0);
  const bags = priceCents > 0 ? Math.max(1, Math.round(goods / priceCents)) : 1;
  const country =
    s.collected_information?.shipping_details?.address?.country ??
    s.shipping_details?.address?.country ??
    s.customer_details?.address?.country ??
    null;
  // Il campo facoltativo "Codice regalo" del Payment Link (qualunque nome): si tiene il primo che sembra un codice TIP-.
  const codice =
    (s.custom_fields ?? [])
      .map((f) => f.text?.value?.trim().toUpperCase().replace(/\s+/g, "") ?? "")
      .map((v) => (/^TIP-?[A-Z0-9]{5}$/.test(v) ? (v.includes("-") ? v : `TIP-${v.slice(3)}`) : ""))
      .find(Boolean) || null;
  return {
    stripe_id: s.id,
    codice,
    amount_cents: s.amount_total,
    currency: (s.currency ?? "eur").toLowerCase(),
    bags,
    email: s.customer_details?.email ? cleanEmail(s.customer_details.email) : null,
    country,
  };
}

export async function recordSale(
  db: Db,
  sale: {
    stripe_id?: string | null;
    amount_cents: number;
    currency: string;
    bags: number;
    email?: string | null;
    country?: string | null;
    manuale?: boolean;
    codice?: string | null;
  },
): Promise<boolean> {
  const rows = await db.query(
    `insert into sales (stripe_id, amount_cents, currency, bags, email, country, manuale, codice)
     values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (stripe_id) do nothing returning id`,
    [sale.stripe_id ?? null, sale.amount_cents, sale.currency, sale.bags, sale.email ?? null, sale.country ?? null, sale.manuale ?? false, sale.codice ?? null],
  );
  if (sale.email) await saveEmail(db, { email: sale.email, fonte: "stripe" });
  return rows.length > 0;
}
