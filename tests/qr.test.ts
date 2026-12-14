import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, setupDb, type Db } from "@/lib/db";
import {
  createQrCode,
  dailyStats,
  getSettings,
  isBot,
  linkTarget,
  whatsappWriters,
  publicOrigin,
  qrStats,
  recordVisit,
  saveSettings,
  paymentLink,
  totalStats,
  visitorId,
} from "@/lib/qr";

let db: Db;

beforeEach(async () => {
  db = await createDb({ memory: true });
  await setupDb(db);
});

afterEach(async () => {
  await db.close();
});

describe("test di mercato con QR", () => {
  it("conta scansioni, persone diverse e chi tocca WhatsApp, per ogni QR", async () => {
    await recordVisit(db, { code: "p1", kind: "scansione", visitor: "anna" });
    await recordVisit(db, { code: "p1", kind: "scansione", visitor: "anna" });
    await recordVisit(db, { code: "p1", kind: "scansione", visitor: "bruno" });
    await recordVisit(db, { code: "p1", kind: "whatsapp", visitor: "anna" });
    await recordVisit(db, { code: "p1", kind: "whatsapp", visitor: "anna" });

    const p1 = (await qrStats(db)).find((q) => q.code === "p1");
    expect(p1).toMatchObject({ code: "p1", scans: 3, people: 2, whatsapp: 1, instagram: 0, sito: 0 });
    expect(await totalStats(db)).toMatchObject({ scans: 3, people: 2, whatsapp: 1 });
    expect((await dailyStats(db))[0]).toMatchObject({ scans: 3, people: 2, whatsapp: 1 });
  });

  it("un codice sconosciuto si conta lo stesso, ma senza QR", async () => {
    await recordVisit(db, { code: "inventato", kind: "scansione", visitor: "anna" });
    expect((await qrStats(db))[0].scans).toBe(0);
    expect((await totalStats(db)).scans).toBe(1);
  });

  it("i nuovi QR accettano solo codici corti e puliti", async () => {
    expect(await createQrCode(db, "p2", "Negozio di Marco")).toBe(true);
    expect(await createQrCode(db, "p2", "Doppione")).toBe(false);
    expect(await createQrCode(db, "Con Spazi", "No")).toBe(false);
    expect((await qrStats(db)).map((q) => q.code)).toEqual(["amico", "p1", "p2"]);
  });

  it("la pagina si cambia da Jarvis e i pulsanti seguono", async () => {
    let settings = await getSettings(db);
    expect(linkTarget("whatsapp", settings)).toBeNull();

    await saveSettings(db, { whatsapp: "333 123 4567", instagram: "@tipflow", sito: "tipflow.shop" });
    settings = await getSettings(db);
    expect(linkTarget("whatsapp", settings)).toMatch(/^https:\/\/wa\.me\/393331234567\?text=Ciao/);
    expect(linkTarget("instagram", settings)).toBe("https://instagram.com/tipflow");
    expect(linkTarget("sito", settings)).toBe("https://tipflow.shop");

    await saveSettings(db, { whatsapp: "+39 333 1234567", instagram: "https://instagram.com/tipflow.it", messaggio_whatsapp: "" });
    settings = await getSettings(db);
    // Senza messaggio scritto da fede si usa quello pronto, in italiano o in inglese.
    expect(linkTarget("whatsapp", settings)).toBe("https://wa.me/393331234567?text=Ciao%2C%20vorrei%20provare%20TIPFLOW");
    expect(linkTarget("whatsapp", settings, "en")).toBe("https://wa.me/393331234567?text=Hi%2C%20I'd%20like%20to%20try%20TIPFLOW");
    expect(linkTarget("instagram", settings)).toBe("https://instagram.com/tipflow.it");
  });

  it("chi ti ha scritto davvero si conta dai numeri in chat, senza la chat di prova", async () => {
    expect(await whatsappWriters(db)).toBe(0);
    await db.query("insert into conversations (phone) values ('393331112222'), ('prova') on conflict do nothing");
    await db.query(
      "insert into chat_messages (phone, author, text) values ('393331112222', 'cliente', 'Ciao'), ('393331112222', 'cliente', 'Ci sei?'), ('prova', 'cliente', 'test')",
    );
    expect(await whatsappWriters(db)).toBe(1);
  });

  it("l'impronta di chi visita è stabile e non contiene l'IP", async () => {
    const a = await visitorId("1.2.3.4", "iPhone");
    expect(a).toBe(await visitorId("1.2.3.4", "iPhone"));
    expect(a).not.toBe(await visitorId("1.2.3.5", "iPhone"));
    expect(a).not.toContain("1.2.3.4");
    expect(isBot("WhatsApp/2.23")).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(false);
  });

  it("il dominio dei QR si ripulisce da virgole, spazi e percorsi", () => {
    expect(publicOrigin("tipflowfilters.com")).toBe("https://tipflowfilters.com");
    expect(publicOrigin("tipflowfilters.com,")).toBe("https://tipflowfilters.com");
    expect(publicOrigin(" https://tipflowfilters.com/ ")).toBe("https://tipflowfilters.com");
    expect(publicOrigin("tipflowfilters.com/qualcosa")).toBe("https://tipflowfilters.com");
    expect(publicOrigin("Tipflowfilters.com.")).toBe("https://tipflowfilters.com");
    expect(publicOrigin("")).toBeNull();
    expect(publicOrigin(undefined)).toBeNull();
    expect(publicOrigin("ciao")).toBeNull();
  });
});

describe("paymentLink", () => {
  const base = { stripe: "", stripe_chf: "" };
  it("senza link il pulsante non compare", () => {
    expect(paymentLink(base, "EUR")).toBeNull();
    expect(paymentLink({ ...base, stripe: "non un link" }, "EUR")).toBeNull();
  });
  it("usa il link in euro con la lingua del sito", () => {
    expect(paymentLink({ ...base, stripe: " https://buy.stripe.com/abc " }, "EUR", "en")).toEqual({
      href: "https://buy.stripe.com/abc?locale=en",
      currency: "EUR",
    });
  });
  it("dalla Svizzera usa il link in franchi, se c'è", () => {
    const s = { stripe: "https://buy.stripe.com/eur", stripe_chf: "https://buy.stripe.com/chf" };
    expect(paymentLink(s, "CHF")).toEqual({ href: "https://buy.stripe.com/chf?locale=it", currency: "CHF" });
    expect(paymentLink({ ...s, stripe_chf: "" }, "CHF")).toEqual({ href: "https://buy.stripe.com/eur?locale=it", currency: "EUR" });
    expect(paymentLink(s, "EUR")?.currency).toBe("EUR");
  });
  it("un link Revolut resta com'è", () => {
    expect(paymentLink({ ...base, stripe: "https://revolut.me/tipflow" }, "EUR", "en")?.href).toBe("https://revolut.me/tipflow");
  });
});
