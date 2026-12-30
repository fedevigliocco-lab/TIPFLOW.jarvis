import type { Db } from "./db";
import { PROVA_PHONE } from "./clienti";

// Il resoconto di Oggi: le chat di oggi (ora italiana) con la riga di Jarvis, più i numeri del giorno.
const TODAY = "date_trunc('day', now() at time zone 'Europe/Rome') at time zone 'Europe/Rome'";

export interface ReportLine {
  phone: string;
  tag: string;
  riga: string;
  serve_fede: boolean;
  last_message_at: string;
}

export interface Report {
  lines: ReportLine[];
  chats: number;
  sales: number;
  bags: number;
  codes: number;
}

const num = (v: unknown) => (v == null ? 0 : Number(v));

// Le chat di oggi con una riga da rifare (mai riassunte o con messaggi nuovi), le più recenti prima.
export async function staleChats(db: Db, limit = 12): Promise<string[]> {
  const rows = await db.query<{ phone: string }>(
    `select phone from conversations
     where phone <> $1 and last_message_at >= ${TODAY} and (riassunto_at is null or riassunto_at < last_message_at)
     order by last_message_at desc limit $2`,
    [PROVA_PHONE, limit],
  );
  return rows.map((r) => r.phone);
}

export async function todayReport(db: Db): Promise<Report> {
  const rows = await db.query<{ phone: string; riassunto: string | null; serve_fede: boolean; last_message_at: string; first: string | null }>(
    `select c.phone, c.riassunto, c.serve_fede, c.last_message_at,
       (select text from chat_messages m where m.phone = c.phone and m.author = 'cliente' order by id desc limit 1) as first
     from conversations c
     where c.phone <> $1 and c.last_message_at >= ${TODAY}
     order by c.last_message_at desc limit 50`,
    [PROVA_PHONE],
  );
  const [counts] = await db.query<{ sales: unknown; bags: unknown; codes: unknown }>(`
    select (select count(*) from sales where created_at >= ${TODAY}) as sales,
           (select coalesce(sum(bags), 0) from sales where created_at >= ${TODAY}) as bags,
           (select count(*) from discount_codes where created_at >= ${TODAY} and phone <> '${PROVA_PHONE}') as codes`);
  const lines = rows.map((r) => {
    const [tag, riga] = r.riassunto?.includes("|") ? r.riassunto.split("|", 2) : ["Chat", `"${(r.first ?? "").slice(0, 80)}"`];
    return { phone: r.phone, tag, riga, serve_fede: r.serve_fede, last_message_at: r.last_message_at };
  });
  return { lines, chats: rows.length, sales: num(counts.sales), bags: num(counts.bags), codes: num(counts.codes) };
}
