import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { saveEmail } from "@/lib/mercato";
import { joinWaitlist, recordShare, saveVote } from "@/lib/prova";
import { visitorId } from "@/lib/qr";
import { isOwner } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const code = z.string().max(20).nullish();
const lang = z.enum(["it", "en"]).default("it");
const Body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("voto"), code, lang, rating: z.number().int().min(1).max(5), comment: z.string().max(1000).nullish() }),
  z.object({
    type: z.literal("prenota"),
    code,
    lang,
    name: z.string().min(1).max(80),
    contact: z.string().min(3).max(200),
    bags: z.number().int().min(1).max(50),
    adult: z.literal(true),
  }),
  z.object({ type: z.literal("condividi"), code, lang, channel: z.string().max(20) }),
  // Email facoltativa per ricontattare (novità e offerte), dopo il voto.
  z.object({ type: z.literal("email"), code, lang, email: z.string().min(3).max(200) }),
]);

// Quello che fa chi arriva dal QR: vota, lascia l'email, prenota, condivide. Pubblico, senza accesso.
export async function POST(request: NextRequest) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const body = parsed.data;

  const h = request.headers;
  // Le prove di fede (entrato in Jarvis da questo telefono) non finiscono nei numeri del test.
  if (await isOwner(h)) return NextResponse.json(body.type === "email" ? { ok: true, codice: "TIP-PROVA" } : { ok: true });
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
  const visitor = await visitorId(ip, h.get("user-agent") ?? "");
  const db = await getDb();

  if (body.type === "voto") {
    await saveVote(db, { visitor, code: body.code, rating: body.rating, comment: body.comment, lang: body.lang });
  } else if (body.type === "prenota") {
    const ok = await joinWaitlist(db, { visitor, code: body.code, name: body.name, contact: body.contact, bags: body.bags, lang: body.lang });
    if (!ok) return NextResponse.json({ ok: false, error: "contatto" }, { status: 400 });
  } else if (body.type === "email") {
    const saved = await saveEmail(db, { email: body.email, fonte: "qr", code: body.code, visitor, lang: body.lang });
    if (!saved) return NextResponse.json({ ok: false, error: "email" }, { status: 400 });
    // Il regalo a sorpresa: il codice per 5 sticker si scopre solo adesso.
    return NextResponse.json({ ok: true, codice: saved.codice });
  } else {
    await recordShare(db, { visitor, code: body.code, channel: body.channel });
  }
  return NextResponse.json({ ok: true });
}
