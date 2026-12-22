import type { Db } from "./db";

// Il test di mercato: QR sui pacchi → pagina pubblica → WhatsApp, Instagram o sito.
// Le stesse impostazioni (numero, prezzo) servono anche al sito vetrina.

export const SETTING_KEYS = ["titolo", "testo", "whatsapp", "messaggio_whatsapp", "messaggio_whatsapp_en", "instagram", "sito", "prezzo", "prezzo_chf", "pezzi", "stripe", "stripe_eu", "stripe_chf", "stripe_2", "stripe_eu_2", "stripe_chf_2", "stripe_5", "stripe_eu_5", "stripe_chf_5", "email", "font_titoli", "font_etichette", "font_testo"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
export type Settings = Record<SettingKey, string>;

export const LINK_KINDS = ["whatsapp", "instagram", "sito"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export type VisitKind = "scansione" | LinkKind | "pagina" | "acquista";
export type WaLang = "it" | "en";

// Il messaggio già scritto quando si apre WhatsApp: basta premere invio. fede lo cambia in Jarvis > Impostazioni.
export const DEFAULT_WA_MESSAGE: Record<WaLang, string> = {
  it: "Ciao, vorrei provare TIPFLOW",
  en: "Hi, I'd like to try TIPFLOW",
};

export function whatsappMessage(settings: Settings, lang: WaLang = "it"): string {
  const own = (lang === "en" ? settings.messaggio_whatsapp_en : settings.messaggio_whatsapp).trim();
  return own || DEFAULT_WA_MESSAGE[lang];
}

export interface QrCode {
  code: string;
  label: string;
  created_at: string;
}

export interface QrStats {
  code: string;
  label: string;
  scans: number;
  people: number;
  whatsapp: number;
  instagram: number;
  sito: number;
}

export interface DayStats {
  day: string;
  scans: number;
  people: number;
  whatsapp: number;
  sito: number; // persone diverse che hanno aperto il sito
  acquista: number; // persone diverse che hanno toccato Acquista
}

const num = (v: unknown) => (v == null ? 0 : Number(v));

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.query<{ key: string; value: string }>("select key, value from settings");
  const settings = Object.fromEntries(SETTING_KEYS.map((k) => [k, ""])) as Settings;
  for (const r of rows) if ((SETTING_KEYS as readonly string[]).includes(r.key)) settings[r.key as SettingKey] = r.value;
  return settings;
}

export async function saveSettings(db: Db, values: Partial<Settings>): Promise<void> {
  for (const key of SETTING_KEYS) {
    if (values[key] === undefined) continue;
    await db.query(
      "insert into settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value",
      [key, values[key]!.trim()],
    );
  }
}

export async function listQrCodes(db: Db): Promise<QrCode[]> {
  return db.query<QrCode>("select code, label, created_at from qr_codes order by created_at, code");
}

export async function getQrCode(db: Db, code: string): Promise<QrCode | null> {
  const rows = await db.query<QrCode>("select code, label, created_at from qr_codes where code = $1", [code]);
  return rows[0] ?? null;
}

// Codici corti e puliti: finiscono stampati dentro il QR.
export function isValidCode(code: string): boolean {
  return /^[a-z0-9-]{1,20}$/.test(code);
}

export async function createQrCode(db: Db, code: string, label: string): Promise<boolean> {
  if (!isValidCode(code) || !label.trim()) return false;
  const rows = await db.query(
    "insert into qr_codes (code, label) values ($1, $2) on conflict (code) do nothing returning code",
    [code, label.trim()],
  );
  return rows.length > 0;
}

export async function recordVisit(db: Db, visit: { code: string | null; kind: VisitKind; visitor: string }): Promise<void> {
  const code = visit.code && (await getQrCode(db, visit.code)) ? visit.code : null;
  await db.query("insert into visits (code, kind, visitor) values ($1, $2, $3)", [code, visit.kind, visit.visitor]);
}

export async function qrStats(db: Db): Promise<QrStats[]> {
  const rows = await db.query<QrStats>(
    `select q.code, q.label,
            count(*) filter (where v.kind = 'scansione') as scans,
            count(distinct v.visitor) filter (where v.kind = 'scansione') as people,
            count(distinct v.visitor) filter (where v.kind = 'whatsapp') as whatsapp,
            count(distinct v.visitor) filter (where v.kind = 'instagram') as instagram,
            count(distinct v.visitor) filter (where v.kind = 'sito') as sito
     from qr_codes q left join visits v on v.code = q.code
     group by q.code, q.label, q.created_at
     order by q.created_at, q.code`,
  );
  return rows.map((r) => ({
    ...r,
    scans: num(r.scans),
    people: num(r.people),
    whatsapp: num(r.whatsapp),
    instagram: num(r.instagram),
    sito: num(r.sito),
  }));
}

// Quante persone ti hanno scritto davvero su WhatsApp (numeri diversi, senza la chat di prova).
// Si conta solo il numero, già nella tua chat: chi tocca il pulsante e non scrive resta anonimo.
export async function whatsappWriters(db: Db, since?: string): Promise<number> {
  const [r] = await db.query<{ n: unknown }>(
    `select count(distinct phone) as n from chat_messages
     where author = 'cliente' and phone <> 'prova' and ($1::timestamptz is null or created_at >= $1::timestamptz)`,
    [since ?? null],
  );
  return num(r?.n);
}

// Totali di tutte le visite (anche chi arriva sulla pagina senza QR), per i riquadri in alto.
export async function totalStats(db: Db): Promise<Omit<QrStats, "code" | "label">> {
  const [r] = await db.query<Record<string, unknown>>(
    `select count(*) filter (where kind = 'scansione') as scans,
            count(distinct visitor) filter (where kind = 'scansione') as people,
            count(distinct visitor) filter (where kind = 'whatsapp') as whatsapp,
            count(distinct visitor) filter (where kind = 'instagram') as instagram,
            count(distinct visitor) filter (where kind = 'sito') as sito
     from visits`,
  );
  return { scans: num(r.scans), people: num(r.people), whatsapp: num(r.whatsapp), instagram: num(r.instagram), sito: num(r.sito) };
}

export async function dailyStats(db: Db, days = 14): Promise<DayStats[]> {
  const rows = await db.query<DayStats>(
    `select to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as day,
            count(*) filter (where kind = 'scansione') as scans,
            count(distinct visitor) filter (where kind = 'scansione') as people,
            count(distinct visitor) filter (where kind = 'whatsapp') as whatsapp,
            count(distinct visitor) filter (where kind = 'pagina') as sito,
            count(distinct visitor) filter (where kind = 'acquista') as acquista
     from visits
     where created_at > now() - make_interval(days => $1)
     group by 1 order by 1 desc`,
    [days],
  );
  return rows.map((r) => ({
    day: r.day,
    scans: num(r.scans),
    people: num(r.people),
    whatsapp: num(r.whatsapp),
    sito: num(r.sito),
    acquista: num(r.acquista),
  }));
}

// Impronta anonima di chi visita: la stessa persona dallo stesso telefono dà sempre la stessa impronta,
// ma dall'impronta non si risale all'indirizzo IP.
export async function visitorId(ip: string, userAgent: string): Promise<string> {
  const enc = new TextEncoder();
  const secret = process.env.CRON_SECRET || process.env.JARVIS_PASSWORD || "tipflow";
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${ip}|${userAgent}`));
  return Array.from(new Uint8Array(sig).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Anteprime di WhatsApp, Telegram e motori di ricerca: non sono persone, non si contano.
export function isBot(userAgent: string): boolean {
  return !userAgent || /bot|crawler|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|curl|wget/i.test(userAgent);
}

// Dove porta ogni pulsante, a partire da quello che fede scrive in Jarvis.
export function linkTarget(kind: LinkKind, settings: Settings, lang: WaLang = "it"): string | null {
  if (kind === "whatsapp") {
    let digits = settings.whatsapp.replace(/\D/g, "");
    if (!digits) return null;
    if (digits.startsWith("00")) digits = digits.slice(2);
    // Numero italiano scritto senza prefisso (es. 333 1234567).
    if (digits.length === 10 && digits.startsWith("3")) digits = `39${digits}`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(whatsappMessage(settings, lang))}`;
  }
  if (kind === "instagram") {
    const ig = settings.instagram.trim();
    if (!ig) return null;
    if (/^https?:\/\//i.test(ig)) return ig;
    const handle = ig.replace(/^@/, "").replace(/^(www\.)?instagram\.com\//i, "").replace(/\/+$/, "");
    return handle ? `https://instagram.com/${encodeURIComponent(handle)}` : null;
  }
  const site = settings.sito.trim();
  if (!site) return null;
  return /^https?:\/\//i.test(site) ? site : `https://${site}`;
}

// L'indirizzo email di "Parla con noi": un mailto se sembra un'email, altrimenti null (il pulsante resta "In arrivo").
export function emailHref(value: string): string | null {
  const v = value.trim().replace(/^mailto:/i, "");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : null;
}

// Il Payment Link di Stripe per il pulsante "Acquista" del sito (Stripe raccoglie indirizzo, telefono e consegna).
// Un link per zona, perché in Stripe la tariffa di consegna vale per tutti i paesi del link:
// Italia (stripe, 4,50 €), resto d'Europa (stripe_eu, 7,99 €), Svizzera (stripe_chf, CHF 4.50).
// Se manca il link della zona il pulsante non compare: un link di un'altra zona non accetterebbe l'indirizzo.
export const SHIPPING: Record<"IT" | "EU" | "CH", number> = { IT: 4.5, EU: 7.99, CH: 4.5 };
const ZONE_KEY = { IT: "stripe", EU: "stripe_eu", CH: "stripe_chf" } as const;
// Da 2 buste in su la consegna è gratis: un secondo Payment Link per zona, senza spedizione e con quantità minima 2.
const ZONE_KEY_2 = { IT: "stripe_2", EU: "stripe_eu_2", CH: "stripe_chf_2" } as const;

export function stripeLink(
  settings: Partial<Pick<Settings, "stripe" | "stripe_eu" | "stripe_chf" | "stripe_2" | "stripe_eu_2" | "stripe_chf_2">>,
  zone: "IT" | "EU" | "CH",
  lang: WaLang = "it",
  multi = false,
): { href: string; currency: "EUR" | "CHF"; shipping: number } | null {
  const href = linkHref(settings[(multi ? ZONE_KEY_2 : ZONE_KEY)[zone]] ?? "");
  if (!href) return null;
  // La pagina di pagamento di Stripe nella lingua del sito.
  const url = new URL(href);
  if (/(^|\.)stripe\.com$/i.test(url.hostname) && !url.searchParams.has("locale")) url.searchParams.set("locale", lang);
  return { href: url.toString(), currency: zone === "CH" ? "CHF" : "EUR", shipping: multi ? 0 : SHIPPING[zone] };
}

// Accetta anche "buy.stripe.com/..." scritto senza https://. null se non è un link.
export function linkHref(value: string): string | null {
  const v = value.trim();
  if (!v || /\s/.test(v)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return url.protocol === "https:" && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

// Il dominio scritto in JARVIS_PUBLIC_URL, ripulito: tiene solo "https://dominio", senza virgole,
// spazi, barre o percorsi finiti lì per sbaglio (la tastiera del telefono ne aggiunge). null se non è un dominio.
export function publicOrigin(value: string | undefined): string | null {
  const first = value?.trim().split(/[\s,;]+/)[0]?.replace(/[.,;/]+$/, "");
  if (!first) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(first) ? first : `https://${first}`);
    return url.hostname.includes(".") ? url.origin : null;
  } catch {
    return null;
  }
}
