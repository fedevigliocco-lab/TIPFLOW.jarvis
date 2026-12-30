import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getQrCode, recordVisit } from "@/lib/qr";
import { SCAN_COOKIE, scanCookieValue } from "@/lib/recensioni";
import { visitorFrom } from "@/lib/visitor";

export const dynamic = "force-dynamic";

// L'indirizzo stampato nel QR. Conta la scansione e porta alla pagina pubblica,
// che fede può cambiare quando vuole: il QR resta sempre lo stesso.
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const visitor = await visitorFrom(request.headers);
  if (visitor) {
    try {
      await recordVisit(await getDb(), { code, kind: "scansione", visitor });
    } catch (error) {
      // Se il conteggio non va, chi ha scansionato arriva comunque alla pagina.
      console.error("Scansione non registrata", error);
    }
  }
  const url = new URL("/tipflow", request.url);
  url.searchParams.set("da", code);
  const response = NextResponse.redirect(url, 303);
  // Chi scansiona ha in mano un pacchetto: lo ricordiamo (cookie firmato) per segnare le sue recensioni come verificate.
  try {
    if (await getQrCode(await getDb(), code)) {
      response.cookies.set(SCAN_COOKIE, await scanCookieValue(code), {
        httpOnly: true,
        sameSite: "lax",
        secure: url.protocol === "https:",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
  } catch (error) {
    console.error("Cookie del campione non salvato", error);
  }
  return response;
}
