import { NextResponse, type NextRequest } from "next/server";
import { isValidSession, SESSION_COOKIE } from "@/lib/auth";

// Pagine aperte a tutti: il sito (italiano e inglese: Acquista in apertura, Home, Parla con noi e Lascia una recensione), il QR con la sua pagina (e il suo invio di voti e prenotazioni), l'accesso
// le chiamate programmate (protette da CRON_SECRET) il webhook di WhatsApp (firmato da Meta), la chat del sito, il contatore
// delle visite al sito e il webhook di Stripe (firmato). Anche le icone del sito (favicon per Google e per i telefoni).
// Tutto il resto è il pannello.
function isPublic(pathname: string): boolean {
  if (["/", "/en", "/parla-con-noi", "/en/contact", "/acquista", "/en/buy", "/home", "/en/home", "/recensione", "/en/review"].includes(pathname)) return true;
  return [
    "/accesso", "/api/agenti/", "/api/whatsapp", "/api/prova", "/api/chat", "/api/visita", "/api/stripe", "/api/recensione",
    "/q/", "/vai/", "/tipflow", "/sito/", "/prova/", "/icon", "/apple-icon",
  ].some((p) => pathname.startsWith(p));
}

// Ogni pagina del pannello (e ogni pulsante) richiede l'accesso.
export async function proxy(request: NextRequest) {
  if (isPublic(request.nextUrl.pathname)) return NextResponse.next();
  if (await isValidSession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (request.method !== "GET") return new NextResponse("Accesso richiesto", { status: 401 });
  const url = new URL("/accesso", request.url);
  url.searchParams.set("da", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // I file statici non passano dal controllo.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.png|robots.txt).*)"],
};
