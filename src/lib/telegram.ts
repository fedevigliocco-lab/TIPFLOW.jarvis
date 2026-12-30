import type { Db } from "./db";

// Avvisi a fede su Telegram (23 dic 2026): l'API di WhatsApp per TIPFLOW è bloccata da Meta, Telegram no ed è gratis.
// Serve TELEGRAM_BOT_TOKEN su Vercel (dal bot creato con @BotFather). La chat di fede si collega da Impostazioni:
// lui scrive /start al bot, poi preme "Collega" e il numero della chat finisce nelle impostazioni (telegram_chat).
const API = "https://api.telegram.org";

export function telegramToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}

export async function telegramChat(db: Db): Promise<string | null> {
  if (process.env.TELEGRAM_CHAT_ID?.trim()) return process.env.TELEGRAM_CHAT_ID.trim();
  const [row] = await db.query<{ value: string }>("select value from settings where key = 'telegram_chat'");
  return row?.value?.trim() || null;
}

async function call(method: string, body: unknown): Promise<{ ok: boolean; result?: unknown; description?: string }> {
  const token = telegramToken();
  if (!token) return { ok: false, description: "Manca TELEGRAM_BOT_TOKEN su Vercel." };
  try {
    const res = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as { ok: boolean; result?: unknown; description?: string };
  } catch (error) {
    return { ok: false, description: error instanceof Error ? error.message : String(error) };
  }
}

// Un avviso con il pulsante che apre la pagina giusta di Jarvis.
export async function sendTelegram(db: Db, text: string, url?: string): Promise<{ ok: boolean; error?: string }> {
  const chat = await telegramChat(db);
  if (!telegramToken() || !chat) return { ok: false, error: "Telegram non collegato." };
  const out = await call("sendMessage", {
    chat_id: chat,
    text: text.slice(0, 3500),
    link_preview_options: { is_disabled: true },
    ...(url ? { reply_markup: { inline_keyboard: [[{ text: "Apri Jarvis", url }]] } } : {}),
  });
  return out.ok ? { ok: true } : { ok: false, error: out.description ?? "Telegram ha rifiutato il messaggio." };
}

// Trova la chat di chi ha scritto al bot per ultimo (fede, dopo /start), la salva e manda un messaggio di prova.
export async function connectTelegram(db: Db): Promise<{ ok: boolean; error?: string }> {
  const updates = await call("getUpdates", { allowed_updates: ["message"] });
  if (!updates.ok) return { ok: false, error: updates.description ?? "Telegram non risponde." };
  const list = (updates.result ?? []) as { message?: { chat?: { id?: number; type?: string } } }[];
  const chat = [...list].reverse().find((u) => u.message?.chat?.type === "private")?.message?.chat?.id;
  if (!chat) return { ok: false, error: "Nessun messaggio trovato: apri il tuo bot su Telegram, scrivi /start e riprova." };
  await db.query(
    "insert into settings (key, value) values ('telegram_chat', $1) on conflict (key) do update set value = excluded.value",
    [String(chat)],
  );
  return sendTelegram(db, "✅ Jarvis collegato. Da ora ti scrivo qui solo quando serve te.");
}
