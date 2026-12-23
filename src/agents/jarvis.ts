import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { customerLabel, explainError, HELP_TASK, leaksInternal } from "@/agents/assistenza";
import {
  addMessage,
  archiveConversation,
  getAssistenzaSettings,
  getConversation,
  getMessages,
  isWebChat,
  PROVA_PHONE,
  saveAssistenzaSettings,
} from "@/lib/clienti";
import { agentModel, costUsd } from "@/lib/cost";
import type { Db } from "@/lib/db";
import { finishRun, getTask, startRun } from "@/lib/repo";
import { sendText } from "@/lib/whatsapp";

// Jarvis, pilota automatico (23 dic 2026). Due lavori:
// 1. fede risponde a un caso con due parole ("sì se è chiusa, entro 14 giorni"): Jarvis scrive il messaggio vero
//    al cliente e, se fede spunta "vale da ora", lo trasforma in una regola che Franco applica da solo.
// 2. Il resoconto di Oggi: una riga per ogni chat su cosa ha fatto Franco.
export const JARVIS_ID = "jarvis";

const Risposta = z.object({
  messaggio_cliente: z.string().describe("Il messaggio per il cliente, nella sua lingua, a nome del team TIPFLOW"),
  regola: z.string().describe("La regola generale per Franco, come istruzione chiara (vuota se non richiesta)"),
});

const SYSTEM_CASO = `Sei Jarvis, l'assistente di fede, titolare di TIPFLOW (filtri a carbone attivo con bocchino, buste da 100).
Franco, l'agente che risponde ai clienti, ha chiesto a fede una decisione. fede ha risposto in due parole: tu trasformi la sua risposta in
1) il messaggio per il cliente: tono umano e caldo, conciso, nella lingua del cliente, al plurale come team TIPFLOW ("noi"). Mai nominare fede, il titolare, Jarvis o Franco, mai dire che qualcuno ha deciso. Riprendi il filo della conversazione, senza salutare di nuovo se la chat è già avviata.
2) se richiesto, la regola per Franco: una frase chiara e generale che vale per tutti i prossimi clienti, senza dettagli del singolo caso.
Non aggiungere promesse, prezzi o condizioni che fede non ha detto.`;

export async function resolveCase(
  db: Db,
  taskId: number,
  words: string,
  options: { rule?: boolean; client?: Anthropic } = {},
): Promise<{ ok: true } | { ok: false; error: string }> {
  const task = await getTask(db, taskId);
  if (!task || task.status !== "da decidere") return { ok: false, error: "Questo caso è già chiuso." };
  const phone = (task.payload as { phone?: string } | null)?.phone;
  if (task.kind !== HELP_TASK || !phone) return { ok: false, error: "Questo caso non ha un cliente a cui scrivere." };
  const conversation = await getConversation(db, phone);
  const history = (await getMessages(db, phone, 16)).map((m) => `${m.author}: ${m.text.slice(0, 600)}`).join("\n");
  const rules = (await getAssistenzaSettings(db)).istruzioni_assistenza;

  const runId = await startRun(db, JARVIS_ID);
  const client = options.client ?? new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: agentModel(),
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Risposta) },
      system: SYSTEM_CASO,
      messages: [
        {
          role: "user",
          content: [
            `Il caso: ${task.breve ?? task.title}`,
            `Dettagli di Franco:\n${task.body}`,
            `Cliente: ${customerLabel(phone, conversation?.name ?? null)}${conversation?.lingua === "en" ? ", pagina in inglese" : ""}.`,
            `La chat (cliente / agente = Franco / fede):\n${history}`,
            rules ? `Regole già date a Franco:\n${rules}` : null,
            `La risposta di fede: "${words}"`,
            options.rule ? "fede ha spuntato \"vale da ora per tutti\": scrivi anche la regola." : "Non serve la regola: lasciala vuota.",
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
      ],
    });
    const usage = {
      model: response.model,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      costUsd: costUsd(response.model, response.usage.input_tokens, response.usage.output_tokens),
    };
    const out = response.parsed_output;
    if (!out?.messaggio_cliente.trim()) {
      await finishRun(db, runId, { status: "errore", summary: "Risposta vuota.", usage });
      return { ok: false, error: "Jarvis non è riuscito a scrivere il messaggio. Riprova o rispondi dalla chat del cliente." };
    }
    const text = out.messaggio_cliente.trim();
    if (leaksInternal(text)) {
      await finishRun(db, runId, { status: "errore", summary: "Il messaggio nominava fede.", usage });
      return { ok: false, error: "Il messaggio nominava te o il titolare: non l'ho mandato. Riprova con altre parole." };
    }
    if (phone !== PROVA_PHONE && !isWebChat(phone)) {
      const sent = await sendText(phone, text);
      if (!sent.ok) {
        await finishRun(db, runId, { status: "errore", summary: `Invio fallito: ${sent.error}`, usage });
        return { ok: false, error: `Messaggio non partito: ${sent.error}` };
      }
    }
    await addMessage(db, { phone, author: "fede", text });
    if (options.rule && out.regola.trim()) await addRule(db, out.regola);
    await archiveConversation(db, phone);
    await db.query("update tasks set note = $2 where id = $1", [taskId, `Tua risposta: ${words}`]);
    await finishRun(db, runId, { status: "fatto", summary: `Risposto al cliente del caso ${taskId}.`, usage });
    return { ok: true };
  } catch (error) {
    console.error("[jarvis]", error);
    const why = explainError(error);
    await finishRun(db, runId, { status: "errore", summary: why });
    return { ok: false, error: why };
  }
}

// Le regole di fede finiscono nelle "Istruzioni in più" di Franco (le stesse di Clienti), con la data.
export async function addRule(db: Db, rule: string) {
  const s = await getAssistenzaSettings(db);
  const day = new Date().toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "Europe/Rome" });
  const updated = [s.istruzioni_assistenza, `- ${rule.trim()} (fede, ${day})`].filter(Boolean).join("\n");
  await saveAssistenzaSettings(db, { istruzioni_assistenza: updated });
}

// --- Resoconto: una riga per chat ---

export const TAGS = ["Vendita", "Sconto", "Domanda", "Reso", "Problema", "Rivenditore", "Altro"] as const;
const Riga = z.object({
  tag: z.enum(TAGS),
  riga: z.string().describe("Cosa è successo e cosa ha fatto Franco, massimo 90 caratteri, in italiano"),
});

const SYSTEM_RIGA = `Riassumi per fede, il titolare di TIPFLOW, una chat tra un cliente e Franco (l'agente del customer care).
Una sola riga in italiano, massimo 90 caratteri, concreta: cosa voleva il cliente e com'è finita (es. "Chiedeva il reso: promesso rimborso se la busta è chiusa", "2 buste a Roma, mandato il link per pagare"). Niente saluti, niente giudizi.
Il tag: Vendita (ordine, link di pagamento, acquisto), Sconto (ha chiesto uno sconto o un codice), Domanda (info sul prodotto, uso, consegna), Reso (reso o rimborso), Problema (reclamo, difetto, pacco, cliente arrabbiato), Rivenditore (negozi, ingrosso), Altro.`;

// Rifà la riga delle chat cambiate dall'ultima volta (al massimo `limit` per volta, in parallelo).
export async function refreshSummaries(db: Db, phones: string[], options: { client?: Anthropic } = {}) {
  if (phones.length === 0) return;
  const client = options.client ?? new Anthropic();
  const runId = await startRun(db, JARVIS_ID);
  const total = { model: agentModel(), input: 0, output: 0, cost: 0, done: 0 };
  await Promise.allSettled(
    phones.map(async (phone) => {
      const history = (await getMessages(db, phone, 30)).map((m) => `${m.author}: ${m.text.slice(0, 400)}`).join("\n");
      const response = await client.beta.messages.parse({
        model: agentModel(),
        max_tokens: 1000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(Riga) },
        system: SYSTEM_RIGA,
        messages: [{ role: "user", content: history || "(chat vuota)" }],
      });
      total.model = response.model;
      total.input += response.usage.input_tokens;
      total.output += response.usage.output_tokens;
      total.cost += costUsd(response.model, response.usage.input_tokens, response.usage.output_tokens);
      const out = response.parsed_output;
      if (!out) return;
      await db.query("update conversations set riassunto = $2, riassunto_at = now() where phone = $1", [
        phone,
        `${out.tag}|${out.riga.trim().slice(0, 140)}`,
      ]);
      total.done++;
    }),
  );
  await finishRun(db, runId, {
    status: total.done === phones.length ? "fatto" : "errore",
    summary: `Resoconto: ${total.done} di ${phones.length} chat riassunte.`,
    usage: { model: total.model, inputTokens: total.input, outputTokens: total.output, costUsd: total.cost },
  });
}
