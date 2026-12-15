import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { replyToCustomer } from "@/agents/assistenza";
import {
  addMessage,
  createWebConversation,
  customerMessagesToday,
  getConversation,
  getMessagesAfter,
  isWebId,
  webChatsToday,
  type ChatMessage,
} from "@/lib/clienti";
import { getDb } from "@/lib/db";
import { isBot, visitorId } from "@/lib/qr";
import { isOwner } from "@/lib/visitor";

// La chat del sito: il cliente scrive, l'agente Assistenza risponde (lo stesso di WhatsApp), 24 ore su 24.
// Pubblica, senza accesso. La conversazione si riconosce dal codice "web_..." che tiene solo il telefono del cliente.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Limiti contro chi abusa (ogni risposta costa): chat nuove per visitatore al giorno e messaggi per chat al giorno.
const MAX_CHATS_PER_DAY = 8;
const MAX_MESSAGES_PER_DAY = 60;
// Breve attesa: se il cliente manda due o tre messaggi di fila, l'agente risponde una volta sola, come su WhatsApp.
const WAIT_MS = Number(process.env.CHAT_WAIT_MS ?? 1500);

const Post = z.object({
  id: z.string().max(40).nullish(),
  text: z.string().trim().min(1).max(1000),
  lang: z.enum(["it", "en"]).default("it"),
  after: z.number().int().min(0).default(0),
});

// Al cliente non si dice chi ha scritto dietro le quinte: agente e fede sono la stessa voce, "tipflow".
type Out = { id: number; from: "tu" | "tipflow"; text: string; at: string };
const out = (messages: ChatMessage[]): Out[] =>
  messages.map((m) => ({ id: m.id, from: m.author === "cliente" ? "tu" : "tipflow", text: m.text, at: new Date(m.created_at).toISOString() }));

const LIMIT_TEXT = {
  it: "Per oggi abbiamo ricevuto tanti messaggi da qui: riprova domani 🙏",
  en: "We've had a lot of messages from here today: please try again tomorrow 🙏",
};

// I messaggi nuovi (per riaprire la chat o vedere una risposta arrivata dopo).
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const after = Number(request.nextUrl.searchParams.get("after") ?? 0) || 0;
  if (!isWebId(id)) return NextResponse.json({ messages: [] });
  const db = await getDb();
  if (!(await getConversation(db, id))) return NextResponse.json({ messages: [], gone: true });
  return NextResponse.json({ messages: out(await getMessagesAfter(db, id, after)) });
}

export async function POST(request: NextRequest) {
  const parsed = Post.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { text, lang, after } = parsed.data;
  const h = request.headers;
  const userAgent = h.get("user-agent") ?? "";
  if (isBot(userAgent)) return NextResponse.json({ ok: false }, { status: 403 });

  const db = await getDb();
  // Le prove di fede (entrato in Jarvis da questo telefono) non hanno limiti.
  const owner = await isOwner(h);
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
  const visitor = owner ? null : await visitorId(ip, userAgent);

  let id = parsed.data.id && isWebId(parsed.data.id) ? parsed.data.id : null;
  if (id && !(await getConversation(db, id))) id = null; // chat cancellata (es. dati del test azzerati): se ne apre una nuova
  if (!id) {
    if (visitor && (await webChatsToday(db, visitor)) >= MAX_CHATS_PER_DAY) {
      return NextResponse.json({ ok: false, limit: LIMIT_TEXT[lang] }, { status: 429 });
    }
    const paese = h.get("x-vercel-ip-country")?.trim().toUpperCase() || null;
    id = await createWebConversation(db, { lingua: lang, paese, visitor });
  } else if (!owner && (await customerMessagesToday(db, id)) >= MAX_MESSAGES_PER_DAY) {
    return NextResponse.json({ ok: false, id, limit: LIMIT_TEXT[lang] }, { status: 429 });
  }

  const messageId = await addMessage(db, { phone: id, author: "cliente", text });
  await new Promise((r) => setTimeout(r, WAIT_MS));
  // Se nel frattempo il cliente ha scritto ancora, risponde la richiesta del messaggio più recente (una risposta sola).
  const result = await replyToCustomer(db, id, { send: true, onlyIfLatest: messageId ?? undefined });
  return NextResponse.json({
    ok: true,
    id,
    answered: result.status !== "saltato",
    messages: out(await getMessagesAfter(db, id, after)),
  });
}
