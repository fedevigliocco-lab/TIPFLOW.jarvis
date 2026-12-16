import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, setupDb, type Db } from "@/lib/db";
import {
  emailHref,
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
  stripeLink,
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

describe("stripeLink", () => {
  const base = { stripe: "", stripe_eu: "", stripe_chf: "" };
  it("senza link il pulsante non compare", () => {
    expect(stripeLink(base, "IT")).toBeNull();
    expect(stripeLink({ ...base, stripe: "non un link" }, "IT")).toBeNull();
  });
  it("Italia: link italiano con la lingua del sito, anche scritto senza https", () => {
    expect(stripeLink({ ...base, stripe: " buy.stripe.com/abc " }, "IT", "en")).toEqual({
      href: "https://buy.stripe.com/abc?locale=en",
      currency: "EUR",
      shipping: 2.99,
    });
  });
  it("ogni zona usa solo il suo link e la sua tariffa", () => {
    const s = { stripe: "https://buy.stripe.com/it", stripe_eu: "https://buy.stripe.com/eu", stripe_chf: "https://buy.stripe.com/ch" };
    expect(stripeLink(s, "EU")).toEqual({ href: "https://buy.stripe.com/eu?locale=it", currency: "EUR", shipping: 7.99 });
    expect(stripeLink(s, "CH")).toEqual({ href: "https://buy.stripe.com/ch?locale=it", currency: "CHF", shipping: 3.99 });
    expect(stripeLink({ ...s, stripe_eu: "" }, "EU")).toBeNull();
    expect(stripeLink({ ...s, stripe_chf: "" }, "CH")).toBeNull();
  });
  it("da 2 pacchi: link della zona senza spedizione", () => {
    const s = { stripe: "https://buy.stripe.com/it", stripe_2: "https://buy.stripe.com/it2", stripe_chf_2: "https://buy.stripe.com/ch2" };
    expect(stripeLink(s, "IT", "it", true)).toEqual({ href: "https://buy.stripe.com/it2?locale=it", currency: "EUR", shipping: 0 });
    expect(stripeLink(s, "CH", "en", true)).toEqual({ href: "https://buy.stripe.com/ch2?locale=en", currency: "CHF", shipping: 0 });
    expect(stripeLink(s, "EU", "it", true)).toBeNull();
  });
});

describe("emailHref", () => {
  it("fa un mailto solo da un indirizzo valido", () => {
    expect(emailHref(" ciao@tipflowfilters.com ")).toBe("mailto:ciao@tipflowfilters.com");
    expect(emailHref("mailto:ciao@tipflowfilters.com")).toBe("mailto:ciao@tipflowfilters.com");
    expect(emailHref("")).toBeNull();
    expect(emailHref("ciao tipflow")).toBeNull();
  });
});
