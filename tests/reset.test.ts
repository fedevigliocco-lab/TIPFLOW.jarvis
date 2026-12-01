import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionToken, SESSION_COOKIE } from "@/lib/auth";
import { createDb, setupDb, type Db } from "@/lib/db";
import { joinWaitlist, provaStats, recordShare, saveVote } from "@/lib/prova";
import { getSettings, qrStats, recordVisit, saveSettings } from "@/lib/qr";
import { countTestData, exportTestData, getBackup, lastBackup, resetTestData } from "@/lib/reset";
import { isOwner, visitorFrom } from "@/lib/visitor";

let db: Db;

beforeEach(async () => {
  db = await createDb({ memory: true });
  await setupDb(db);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await db.close();
});

describe("azzerare i dati del test", () => {
  it("salva una copia, svuota solo i dati del test e lascia impostazioni e QR", async () => {
    await saveSettings(db, { prezzo: "22" });
    await recordVisit(db, { code: "p1", kind: "scansione", visitor: "fede" });
    await recordVisit(db, { code: "p1", kind: "whatsapp", visitor: "fede" });
    await saveVote(db, { visitor: "fede", code: "p1", rating: 5, comment: "prova", lang: "it" });
    await joinWaitlist(db, { visitor: "fede", code: "p1", name: "Fede", contact: "333 1234567", bags: 1, lang: "it" });
    await recordShare(db, { visitor: "fede", code: "p1", channel: "whatsapp" });

    expect(await countTestData(db)).toEqual({ visits: 2, feedback: 1, waitlist: 1, shares: 1 });
    expect((await exportTestData(db)).visits).toHaveLength(2);

    expect(await resetTestData(db)).toBe(5);
    expect(await countTestData(db)).toEqual({ visits: 0, feedback: 0, waitlist: 0, shares: 0 });
    expect(await provaStats(db)).toMatchObject({ scans: 0, votes: 0, booked: 0, shares: 0 });

    const backup = await lastBackup(db);
    expect(backup).not.toBeNull();
    const copy = (await getBackup(db, backup!.id)) as Record<string, unknown[]>;
    expect(copy.visits).toHaveLength(2);
    expect(copy.feedback).toMatchObject([{ rating: 5, comment: "prova" }]);
    expect(copy.waitlist).toHaveLength(1);
    expect(copy.shares).toHaveLength(1);

    expect((await getSettings(db)).prezzo).toBe("22");
    expect((await qrStats(db)).map((q) => q.code)).toContain("p1");
  });

  it("anche con niente da azzerare salva una copia vuota", async () => {
    expect(await resetTestData(db)).toBe(0);
    expect(await lastBackup(db)).not.toBeNull();
  });
});

describe("le prove di fede non si contano", () => {
  const phone = { "user-agent": "Mozilla/5.0 (iPhone)", "x-forwarded-for": "1.2.3.4" };

  it("chi è entrato in Jarvis non viene contato, gli altri sì", async () => {
    vi.stubEnv("JARVIS_PASSWORD", "graffiti-2026");
    const logged = new Headers({ ...phone, cookie: `altro=1; ${SESSION_COOKIE}=${await sessionToken("graffiti-2026")}` });
    expect(await isOwner(logged)).toBe(true);
    expect(await visitorFrom(logged)).toBeNull();

    const stranger = new Headers({ ...phone, cookie: `${SESSION_COOKIE}=sbagliato` });
    expect(await isOwner(stranger)).toBe(false);
    expect(await visitorFrom(stranger)).toMatch(/^[0-9a-f]{24}$/);
    expect(await visitorFrom(new Headers(phone))).toMatch(/^[0-9a-f]{24}$/);
  });

  it("senza password (in locale) conta tutti", async () => {
    vi.stubEnv("JARVIS_PASSWORD", "");
    expect(await isOwner(new Headers({ ...phone, cookie: `${SESSION_COOKIE}=x` }))).toBe(false);
  });
});
