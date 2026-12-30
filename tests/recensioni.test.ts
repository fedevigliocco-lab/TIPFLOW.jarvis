import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, setupDb, type Db } from "@/lib/db";
import { recordSale } from "@/lib/mercato";
import { createQrCode } from "@/lib/qr";
import {
  deleteReview,
  listReviews,
  publicReviews,
  saveReview,
  scanCookieCode,
  scanCookieValue,
  setReviewApproved,
} from "@/lib/recensioni";

let db: Db;

beforeEach(async () => {
  db = await createDb({ memory: true });
  await setupDb(db);
  await createQrCode(db, "c1", "Campioni");
});

afterEach(async () => {
  await db.close();
});

describe("recensioni", () => {
  it("si salvano nascoste, con data e verifica", async () => {
    const campione = await saveReview(db, { name: "Marco", rating: 5, body: "Tiro fresco", fonte: "qr", scanCode: "c1", lang: "it" });
    expect(campione?.verifica).toBe("campione");

    await recordSale(db, { amount_cents: 2340, currency: "eur", bags: 1, email: "anna@mail.it", manuale: true });
    const acquisto = await saveReview(db, { name: "Anna", rating: 4, body: "Ottimo", email: " Anna@Mail.it ", fonte: "sito", lang: "it" });
    expect(acquisto?.verifica).toBe("acquisto");

    const nessuna = await saveReview(db, { name: "Luca", rating: 3, body: "Così così", fonte: "sito", scanCode: "falso", lang: "en" });
    expect(nessuna?.verifica).toBe("nessuna");

    const all = await listReviews(db);
    expect(all).toHaveLength(3);
    expect(all.every((r) => !r.approvata && r.created_at)).toBe(true);
    expect(await publicReviews(db)).toEqual([]);
  });

  it("scarta recensioni vuote o con email sbagliata", async () => {
    expect(await saveReview(db, { name: "M", rating: 5, body: "Bello", fonte: "sito", lang: "it" })).toBeNull();
    expect(await saveReview(db, { name: "Marco", rating: 0, body: "Bello", fonte: "sito", lang: "it" })).toBeNull();
    expect(await saveReview(db, { name: "Marco", rating: 5, body: " ", fonte: "sito", lang: "it" })).toBeNull();
    expect(await saveReview(db, { name: "Marco", rating: 5, body: "Bello", email: "nonvalida", fonte: "sito", lang: "it" })).toBeNull();
  });

  it("sul sito solo quelle approvate, senza email", async () => {
    const a = await saveReview(db, { name: "Marco", rating: 5, body: "Top", email: "m@mail.it", fonte: "sito", lang: "it" });
    const b = await saveReview(db, { name: "Sara", rating: 4, body: "Brava", fonte: "qr", scanCode: "c1", lang: "it" });
    await setReviewApproved(db, b!.id, true);
    const pub = await publicReviews(db);
    expect(pub.map((r) => r.name)).toEqual(["Sara"]);
    expect(pub[0]).not.toHaveProperty("email");
    await setReviewApproved(db, b!.id, false);
    expect(await publicReviews(db)).toEqual([]);
    await deleteReview(db, a!.id);
    expect((await listReviews(db)).map((r) => r.name)).toEqual(["Sara"]);
  });

  it("il cookie del QR non si può falsificare", async () => {
    const v = await scanCookieValue("c1");
    expect(await scanCookieCode(v)).toBe("c1");
    expect(await scanCookieCode(v.replace("c1.", "c2."))).toBeNull();
    expect(await scanCookieCode("c1.abc")).toBeNull();
    expect(await scanCookieCode(null)).toBeNull();
  });
});
