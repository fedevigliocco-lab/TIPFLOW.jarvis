import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { recordVisit } from "@/lib/qr";
import { visitorFrom } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const Body = z.object({ kind: z.enum(["pagina", "acquista"]), code: z.string().max(20).nullish() });

// Il sito avvisa quando qualcuno lo apre ("pagina") o tocca Acquista. Robot e fede non si contano.
export async function POST(request: NextRequest) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const visitor = await visitorFrom(request.headers);
  if (visitor) {
    try {
      await recordVisit(await getDb(), { code: parsed.data.code?.toLowerCase() ?? null, kind: parsed.data.kind, visitor });
    } catch (error) {
      console.error("Visita non registrata", error);
    }
  }
  return NextResponse.json({ ok: true });
}
