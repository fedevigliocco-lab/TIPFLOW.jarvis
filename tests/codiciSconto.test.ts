import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { creaCodiceSconto } from "@/lib/codiciSconto";
import { createDb, setupDb, type Db } from "@/lib/db";

let db: Db;
beforeEach(async () => {
  db = await createDb({ memory: true });
  await setupDb(db);
});
afterEach(async () => {
  await db.close();
});

// Finto Stripe: registra le chiamate e risponde con un id.
function fakeStripe() {
  const calls: { path: string; params: URLSearchParams }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    calls.push({ path: new URL(url).pathname, params: new URLSearchParams(String(init.body)) });
    return new Response(JSON.stringify({ id: `id_${calls.length}` }), { status: 200 });
  }) as unknown as typeof fetch;
  return { calls, fetcher };
}

describe("codici sconto quantità", () => {
  it("10 buste in Italia: 19 € di sconto, una volta, minimo 10 buste a prezzo pieno", async () => {
    const { calls, fetcher } = fakeStripe();
    const code = await creaCodiceSconto(db, { phone: "web_x", buste: 10, zona: "IT", prezzoPienoCents: 1890 }, { key: "rk_test", fetcher });
    expect(code.totaleCents).toBe(17000);
    expect(code.codice).toMatch(/^TIPFLOW10[0-9A-F]{6}$/);
    expect(calls.map((c) => c.path)).toEqual(["/v1/coupons", "/v1/promotion_codes"]);
    const coupon = calls[0].params;
    expect(coupon.get("amount_off")).toBe("1900");
    expect(coupon.get("currency")).toBe("eur");
    expect(coupon.get("max_redemptions")).toBe("1");
    const promo = calls[1].params;
    expect(promo.get("coupon")).toBe("id_1");
    expect(promo.get("max_redemptions")).toBe("1");
    expect(promo.get("restrictions[minimum_amount]")).toBe("18900");
    expect(promo.get("code")).toBe(code.codice);
  });

  it("Svizzera in franchi", async () => {
    const { calls, fetcher } = fakeStripe();
    await creaCodiceSconto(db, { phone: "web_x", buste: 8, zona: "CH", prezzoPienoCents: 1890 }, { key: "rk_test", fetcher });
    expect(calls[0].params.get("currency")).toBe("chf");
    expect(calls[1].params.get("restrictions[minimum_amount_currency]")).toBe("chf");
  });

  it("niente codice fuori da 8-19 buste, senza chiave o dopo 2 codici", async () => {
    const { fetcher } = fakeStripe();
    const base = { phone: "web_y", zona: "IT" as const, prezzoPienoCents: 1890 };
    await expect(creaCodiceSconto(db, { ...base, buste: 7 }, { key: "k", fetcher })).rejects.toThrow("da 8 a 19");
    await expect(creaCodiceSconto(db, { ...base, buste: 20 }, { key: "k", fetcher })).rejects.toThrow("da 8 a 19");
    await expect(creaCodiceSconto(db, { ...base, buste: 10 }, { key: "", fetcher })).rejects.toThrow("STRIPE_SECRET_KEY");
    await creaCodiceSconto(db, { ...base, buste: 10 }, { key: "k", fetcher });
    await creaCodiceSconto(db, { ...base, buste: 12 }, { key: "k", fetcher });
    await expect(creaCodiceSconto(db, { ...base, buste: 10 }, { key: "k", fetcher })).rejects.toThrow("abbastanza codici");
  });
});
