import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { cookieFrom, SCAN_COOKIE, saveReview, scanCookieCode } from "@/lib/recensioni";
import { isOwner, visitorFrom } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const Body = z.object({
  fonte: z.enum(["qr", "sito"]),
  code: z.string().max(20).nullish(),
  lang: z.enum(["it", "en"]).default("it"),
  name: z.string().max(80),
  rating: z.number().int().min(1).max(5),
  body: z.string().max(2000),
  email: z.string().max(200).nullish(),
  // Campo nascosto: le persone non lo vedono, i robot lo riempiono.
  sito_web: z.string().max(200).nullish(),
});

// Chi lascia una recensione (pagina del QR o sito). Si salva nascosta: la vede solo fede in Jarvis > Test mercato.
export async function POST(request: NextRequest) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const b = parsed.data;
  if (b.sito_web) return NextResponse.json({ ok: true });
  // Le prove di fede da Jarvis non finiscono tra le recensioni.
  if (await isOwner(request.headers)) return NextResponse.json({ ok: true, prova: true });

  const db = await getDb();
  const visitor = await visitorFrom(request.headers);
  // Un freno allo spam: al massimo 3 recensioni al giorno dallo stesso telefono.
  if (visitor) {
    const [r] = await db.query<{ n: unknown }>(
      "select count(*) as n from reviews where visitor = $1 and created_at > now() - interval '1 day'",
      [visitor],
    );
    if (Number(r?.n ?? 0) >= 3) return NextResponse.json({ ok: false, error: "troppe" }, { status: 429 });
  }
  const saved = await saveReview(db, {
    name: b.name,
    rating: b.rating,
    body: b.body,
    email: b.email,
    fonte: b.fonte,
    code: b.code,
    scanCode: await scanCookieCode(cookieFrom(request.headers, SCAN_COOKIE)),
    visitor,
    lang: b.lang,
  });
  if (!saved) return NextResponse.json({ ok: false, error: "dati" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
