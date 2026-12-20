import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, setupDb, type Db } from "@/lib/db";
import {
  apprezzamento,
  listEmails,
  recordSale,
  saleFromSession,
  salesStats,
  saveEmail,
  siteStats,
  verifyStripeSignature,
  writerStats,
} from "@/lib/mercato";
import { recordVisit } from "@/lib/qr";

let db: Db;

beforeEach(async () => {
  db = await createDb({ memory: true });
  await setupDb(db);
});

afterEach(async () => {
  await db.close();
});

describe("Test mercato", () => {
  it("separa chi arriva sul sito senza QR da chi viene dal QR", async () => {
    await recordVisit(db, { code: "p1", kind: "scansione", visitor: "a" });
    await recordVisit(db, { code: null, kind: "pagina", visitor: "a" });
    await recordVisit(db, { code: null, kind: "pagina", visitor: "b" });
    await recordVisit(db, { code: null, kind: "pagina", visitor: "b" });
    await recordVisit(db, { code: null, kind: "acquista", visitor: "b" });
    expect(await siteStats(db)).toEqual({ people: 2, siteOnly: 1, fromQr: 1, buyTaps: 1 });
  });

  it("indice di apprezzamento: chi scansiona e poi fa un passo da solo", async () => {
    for (const v of ["a", "b", "c", "d"]) await recordVisit(db, { code: "p1", kind: "scansione", visitor: v });
    await recordVisit(db, { code: null, kind: "pagina", visitor: "a" });
    await saveEmail(db, { email: "x@y.it", fonte: "qr", visitor: "b" });
    expect(await apprezzamento(db)).toEqual({ scanners: 4, engaged: 2 });
  });

  it("conta chi ha scritto nella chat del sito, senza le prove di fede", async () => {
    await db.query("insert into conversations (phone, canale, visitor) values ('web_1', 'sito', 'v1'), ('web_2', 'sito', null), ('web_3', 'sito', 'v3')");
    await db.query("insert into chat_messages (phone, author, text) values ('web_1', 'cliente', 'ciao'), ('web_2', 'cliente', 'prova mia'), ('web_3', 'agente', 'ciao')");
    expect(await writerStats(db)).toEqual({ total: 1, sito: 1, whatsapp: 0 });
  });

  it("email: una sola volta, valide, con la vecchia lista d'attesa", async () => {
    const first = await saveEmail(db, { email: " Mario@Email.IT ", fonte: "qr" });
    expect(first?.codice).toMatch(/^TIP-[A-HJ-NP-Z2-9]{5}$/);
    // Stessa email: stesso codice regalo, una riga sola.
    expect((await saveEmail(db, { email: "mario@email.it", fonte: "stripe" }))?.codice).toBe(first?.codice);
    expect(await saveEmail(db, { email: "non-una-mail", fonte: "qr" })).toBeNull();
    await db.query("insert into waitlist (contact, contact_kind, name, bags) values ('lu@ca.it', 'email', 'Luca', 1), ('393331234567', 'whatsapp', 'Ann', 1)");
    const emails = await listEmails(db);
    expect(emails.map((e) => [e.email, e.fonte]).sort()).toEqual([["lu@ca.it", "lista"], ["mario@email.it", "qr"]]);
  });
});

describe("Stripe", () => {
  const secret = "whsec_test";
  const sign = (payload: string, t: number) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;

  it("accetta solo firme giuste e recenti", async () => {
    const now = 1_800_000_000;
    const body = '{"type":"checkout.session.completed"}';
    expect(await verifyStripeSignature(body, sign(body, now), secret, now)).toBe(true);
    expect(await verifyStripeSignature(body + " ", sign(body, now), secret, now)).toBe(false);
    expect(await verifyStripeSignature(body, sign(body, now - 1000), secret, now)).toBe(false);
    expect(await verifyStripeSignature(body, null, secret, now)).toBe(false);
  });

  it("ricava buste, paese ed email dal checkout e non conta due volte", async () => {
    const session = {
      id: "cs_1",
      amount_total: 4230,
      currency: "eur",
      payment_status: "paid",
      shipping_cost: { amount_total: 450 },
      customer_details: { email: "Cli@Ente.it", address: { country: "IT" } },
      custom_fields: [{ key: "codiceregalo", text: { value: " tip-ab3cd " } }],
    };
    const sale = saleFromSession(session, 1890)!;
    expect(sale).toMatchObject({ bags: 2, amount_cents: 4230, email: "cli@ente.it", country: "IT", codice: "TIP-AB3CD" });
    expect(saleFromSession({ ...session, payment_status: "unpaid" }, 1890)).toBeNull();
    expect(await recordSale(db, sale)).toBe(true);
    expect(await recordSale(db, sale)).toBe(false);
    await recordSale(db, { amount_cents: 2340, currency: "chf", bags: 1, manuale: true });
    expect(await salesStats(db)).toEqual({ count: 2, bags: 3, eur: 4230, chf: 2340 });
    expect((await listEmails(db))[0]).toMatchObject({ email: "cli@ente.it", fonte: "stripe" });
  });
});
