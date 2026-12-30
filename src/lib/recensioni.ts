import type { Db } from "./db";
import { cleanEmail } from "./mercato";
import { getQrCode } from "./qr";

// Recensioni (23 dic 2026, fede): si salvano con data e verifica, restano nascoste.
// Compaiono sul sito solo quelle che fede approva in Jarvis, e solo se accende "Mostra sul sito".

export type Verifica = "campione" | "acquisto" | "nessuna";
export type FonteRecensione = "qr" | "sito";

export interface Review {
  id: number;
  name: string;
  rating: number;
  body: string;
  email: string | null;
  verifica: Verifica;
  fonte: FonteRecensione;
  code: string | null;
  lang: "it" | "en";
  approvata: boolean;
  created_at: string;
}

export interface PublicReview {
  id: number;
  name: string;
  rating: number;
  body: string;
  verifica: Verifica;
  created_at: string;
}

// Il cookie che il QR lascia sul telefono di chi lo scansiona: la prova che ha in mano un pacchetto.
// Firmato, così non si può scrivere a mano.
export const SCAN_COOKIE = "tf_campione";

async function hmac(text: string): Promise<string> {
  const enc = new TextEncoder();
  const secret = process.env.CRON_SECRET || process.env.JARVIS_PASSWORD || "tipflow";
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`campione|${text}`));
  return Array.from(new Uint8Array(sig).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function scanCookieValue(code: string): Promise<string> {
  return `${code}.${await hmac(code)}`;
}

// Il codice del QR scritto nel cookie, se la firma è giusta. null altrimenti.
export async function scanCookieCode(value: string | undefined | null): Promise<string | null> {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const code = value.slice(0, dot);
  return /^[a-z0-9-]{1,20}$/.test(code) && value.slice(dot + 1) === (await hmac(code)) ? code : null;
}

export function cookieFrom(headers: Headers, name: string): string | null {
  const raw = headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  return raw ? decodeURIComponent(raw) : null;
}

// Un nome breve, solo nome o iniziale: sul sito si vede così.
export function cleanName(value: string): string | null {
  const name = value.replace(/\s+/g, " ").trim().slice(0, 40);
  return name.length >= 2 ? name : null;
}

export async function saveReview(
  db: Db,
  review: {
    name: string;
    rating: number;
    body: string;
    email?: string | null;
    fonte: FonteRecensione;
    code?: string | null;
    scanCode?: string | null; // dal cookie firmato del QR
    visitor?: string | null;
    lang: "it" | "en";
  },
): Promise<{ id: number; verifica: Verifica } | null> {
  const name = cleanName(review.name);
  const rating = Math.round(review.rating);
  const body = review.body.replace(/\r/g, "").trim().slice(0, 1500);
  if (!name || rating < 1 || rating > 5 || body.length < 3) return null;
  const email = review.email ? cleanEmail(review.email) : null;
  if (review.email?.trim() && !email) return null;

  // Prima l'acquisto (la prova più forte), poi il pacchetto campione.
  let verifica: Verifica = "nessuna";
  if (email) {
    const [sale] = await db.query("select 1 from sales where lower(email) = $1 limit 1", [email]);
    if (sale) verifica = "acquisto";
  }
  if (verifica === "nessuna" && review.scanCode && (await getQrCode(db, review.scanCode))) verifica = "campione";

  const code = review.scanCode ?? review.code ?? null;
  const known = code && (await getQrCode(db, code.toLowerCase())) ? code.toLowerCase() : null;
  const [row] = await db.query<{ id: unknown }>(
    `insert into reviews (name, rating, body, email, verifica, fonte, code, visitor, lang)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
    [name, rating, body, email, verifica, review.fonte, known, review.visitor ?? null, review.lang],
  );
  return { id: Number(row.id), verifica };
}

export async function listReviews(db: Db): Promise<Review[]> {
  const rows = await db.query<Review>(
    `select id, name, rating, body, email, verifica, fonte, code, lang, approvata, created_at
     from reviews order by created_at desc, id desc`,
  );
  return rows.map((r) => ({ ...r, id: Number(r.id), rating: Number(r.rating) }));
}

export async function setReviewApproved(db: Db, id: number, approvata: boolean): Promise<void> {
  await db.query("update reviews set approvata = $2 where id = $1", [id, approvata]);
}

export async function deleteReview(db: Db, id: number): Promise<void> {
  await db.query("delete from reviews where id = $1", [id]);
}

// Quelle che il sito può mostrare: approvate da fede, più recenti prima. Senza email né dati del visitatore.
export async function publicReviews(db: Db, limit = 12): Promise<PublicReview[]> {
  const rows = await db.query<PublicReview>(
    `select id, name, rating, body, verifica, created_at from reviews
     where approvata order by created_at desc, id desc limit $1`,
    [limit],
  );
  return rows.map((r) => ({ ...r, id: Number(r.id), rating: Number(r.rating) }));
}
