import crypto from "node:crypto";
import type { Db } from "@/lib/db";

// Codici sconto quantità creati da Franco (fede, 22 dic 2026): solo se il cliente chiede uno sconto,
// da 8 a 19 buste, 17 € (CHF 17) a busta invece del prezzo pieno. Franco crea su Stripe un codice promozionale
// valido UNA volta, che scade dopo pochi giorni e che non vale sotto il numero di buste concordato
// (minimo d'ordine = buste × prezzo pieno). Il cliente lo inserisce nel link "da 2 buste in su" (consegna gratis).
// Serve STRIPE_SECRET_KEY su Vercel: chiave limitata con permesso Scrittura su Coupon e Codici promozionali.

export const SCONTO_MIN = 8;
export const SCONTO_MAX = 19;
export const PREZZO_SCONTO_CENTS = 1700;
export const GIORNI_VALIDITA = 7;
// Per non regalare codici a raffica: al massimo 2 per chat nelle ultime 24 ore.
export const MAX_CODICI_PER_CHAT = 2;
// Versione dell'API Stripe fissata: i parametri qui sotto sono quelli di questa versione.
const STRIPE_VERSION = "2024-06-20";

export type Zona = "IT" | "EU" | "CH";

export interface CodiceSconto {
  codice: string;
  buste: number;
  zona: Zona;
  valuta: "EUR" | "CHF";
  scontoCents: number;
  totaleCents: number;
  scade: Date;
}

type Fetch = typeof fetch;

async function stripePost(key: string, path: string, params: Record<string, string>, fetcher: Fetch) {
  const res = await fetcher(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": STRIPE_VERSION,
    },
    body: new URLSearchParams(params).toString(),
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!res.ok || !data.id) throw new Error(data.error?.message || `Stripe ha risposto ${res.status}`);
  return data.id;
}

export async function codiciRecenti(db: Db, phone: string): Promise<number> {
  const [row] = await db.query<{ n: number }>(
    "select count(*)::int as n from discount_codes where phone = $1 and created_at > now() - interval '24 hours'",
    [phone],
  );
  return row?.n ?? 0;
}

export async function creaCodiceSconto(
  db: Db,
  input: { phone: string; buste: number; zona: Zona; prezzoPienoCents: number },
  options: { key?: string; fetcher?: Fetch; now?: Date } = {},
): Promise<CodiceSconto> {
  const key = (options.key ?? process.env.STRIPE_SECRET_KEY ?? "").trim();
  if (!key) throw new Error("manca STRIPE_SECRET_KEY su Vercel: il codice non si può creare");
  const { buste, zona, prezzoPienoCents } = input;
  if (!Number.isInteger(buste) || buste < SCONTO_MIN || buste > SCONTO_MAX) {
    throw new Error(`lo sconto vale solo da ${SCONTO_MIN} a ${SCONTO_MAX} buste`);
  }
  if (prezzoPienoCents <= PREZZO_SCONTO_CENTS) throw new Error("il prezzo pieno non è più alto di quello scontato");
  if ((await codiciRecenti(db, input.phone)) >= MAX_CODICI_PER_CHAT) {
    throw new Error("a questo cliente sono già stati creati abbastanza codici oggi");
  }

  const valuta = zona === "CH" ? "CHF" : "EUR";
  const scontoCents = buste * (prezzoPienoCents - PREZZO_SCONTO_CENTS);
  const minimoCents = buste * prezzoPienoCents;
  const now = options.now ?? new Date();
  const scade = new Date(now.getTime() + GIORNI_VALIDITA * 24 * 3600 * 1000);
  const scadeUnix = String(Math.floor(scade.getTime() / 1000));
  const codice = `TIPFLOW${buste}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const fetcher = options.fetcher ?? fetch;

  const coupon = await stripePost(
    key,
    "coupons",
    {
      amount_off: String(scontoCents),
      currency: valuta.toLowerCase(),
      duration: "once",
      max_redemptions: "1",
      redeem_by: scadeUnix,
      name: `Sconto ${buste} buste`,
      "metadata[buste]": String(buste),
      "metadata[zona]": zona,
    },
    fetcher,
  );
  await stripePost(
    key,
    "promotion_codes",
    {
      coupon,
      code: codice,
      max_redemptions: "1",
      expires_at: scadeUnix,
      "restrictions[minimum_amount]": String(minimoCents),
      "restrictions[minimum_amount_currency]": valuta.toLowerCase(),
      "metadata[buste]": String(buste),
    },
    fetcher,
  );

  await db.query("insert into discount_codes (code, phone, bags, zone, currency, discount_cents) values ($1, $2, $3, $4, $5, $6)", [
    codice,
    input.phone,
    buste,
    zona,
    valuta,
    scontoCents,
  ]);
  return { codice, buste, zona, valuta, scontoCents, totaleCents: buste * PREZZO_SCONTO_CENTS, scade };
}
