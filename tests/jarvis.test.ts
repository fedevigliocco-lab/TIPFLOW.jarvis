import type Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { replyToCustomer } from "@/agents/assistenza";
import { refreshSummaries, resolveCase } from "@/agents/jarvis";
import { addMessage, getAssistenzaSettings, getConversation, getMessages } from "@/lib/clienti";
import { createDb, setupDb, type Db } from "@/lib/db";
import { shipTo } from "@/lib/mercato";
import { staleChats, todayReport } from "@/lib/resoconto";
import { listTasks } from "@/lib/repo";

type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };
const usage = { input_tokens: 500, output_tokens: 50 };

// Franco (create) e Jarvis (parse) finti.
function fakeFranco(script: { stop_reason: string; content: Block[] }[]) {
  return {
    beta: { messages: { create: async () => ({ model: "claude-opus-5-5", usage, ...script.shift()! }) } },
  } as unknown as Anthropic;
}
function fakeJarvis(outputs: unknown[]) {
  const calls: unknown[] = [];
  const client = {
    beta: {
      messages: {
        parse: async (params: unknown) => {
          calls.push(JSON.parse(JSON.stringify(params)));
          return { model: "claude-opus-5-5", usage, stop_reason: "end_turn", content: [], parsed_output: outputs.shift() };
        },
      },
    },
  } as unknown as Anthropic;
  return { client, calls };
}
const say = (text: string) => ({ stop_reason: "end_turn", content: [{ type: "text" as const, text }] });
const use = (name: string, input: unknown) => ({ stop_reason: "tool_use", content: [{ type: "tool_use" as const, id: `t-${name}`, name, input }] });

const WEB = "web_abc123def456";
let db: Db;
beforeEach(async () => {
  db = await createDb({ memory: true });
  await setupDb(db);
});
afterEach(async () => {
  await db.close();
});

async function caseFromFranco() {
  await addMessage(db, { phone: WEB, author: "cliente", text: "Prendo 8 buste, ma se non mi piacciono?" });
  await replyToCustomer(db, WEB, {
    client: fakeFranco([
      use("chiama_fede", { motivo: "reso se non piace", riepilogo: "8 buste, chiede reso", per_fede: "Cliente sul sito, 8 buste: se non gli piacciono, lo rimborsiamo?" }),
      say("Verifichiamo e ti facciamo sapere a breve!"),
    ]),
  });
  return (await listTasks(db))[0];
}

describe("pilota automatico", () => {
  it("il caso arriva a fede con una frase corta", async () => {
    const task = await caseFromFranco();
    expect(task.breve).toBe("Cliente sul sito, 8 buste: se non gli piacciono, lo rimborsiamo?");
  });

  it("fede risponde in due parole: Jarvis scrive al cliente, salva la regola, chiude il caso", async () => {
    const task = await caseFromFranco();
    const { client, calls } = fakeJarvis([
      { messaggio_cliente: "Se la busta è ancora chiusa ti rimborsiamo entro 14 giorni 🙌", regola: "Reso: rimborso se la busta è chiusa, entro 14 giorni." },
    ]);
    const out = await resolveCase(db, task.id, "sì se chiusa, 14 giorni", { rule: true, client });

    expect(out.ok).toBe(true);
    expect(JSON.stringify(calls[0])).toContain("sì se chiusa, 14 giorni");
    expect((await getMessages(db, WEB)).at(-1)).toMatchObject({ author: "fede", text: expect.stringContaining("rimborsiamo") });
    expect((await getAssistenzaSettings(db)).istruzioni_assistenza).toMatch(/^- Reso: rimborso se la busta è chiusa/);
    expect(await listTasks(db)).toHaveLength(0);
    expect(await getConversation(db, WEB)).toMatchObject({ serve_fede: false, in_mano_a_fede: false });
  });

  it("senza la spunta non salva regole", async () => {
    const task = await caseFromFranco();
    const { client } = fakeJarvis([{ messaggio_cliente: "Nessun problema, ti rimborsiamo.", regola: "qualcosa" }]);
    await resolveCase(db, task.id, "rimborsalo", { client });
    expect((await getAssistenzaSettings(db)).istruzioni_assistenza).toBe("");
  });

  it("non manda al cliente un messaggio che nomina fede, e il caso resta aperto", async () => {
    const task = await caseFromFranco();
    const { client } = fakeJarvis([{ messaggio_cliente: "Ti scrive fede, il titolare", regola: "" }]);
    const out = await resolveCase(db, task.id, "digli che gli scrivo io", { client });
    expect(out.ok).toBe(false);
    expect((await getMessages(db, WEB)).at(-1)?.author).toBe("agente");
    expect(await listTasks(db)).toHaveLength(1);
  });

  it("il resoconto ha una riga per chat, rifatta solo se arrivano messaggi nuovi", async () => {
    await caseFromFranco();
    expect(await staleChats(db)).toEqual([WEB]);
    const { client } = fakeJarvis([{ tag: "Reso", riga: "Chiedeva il reso su 8 buste: in attesa della tua risposta" }]);
    await refreshSummaries(db, [WEB], { client });
    expect(await staleChats(db)).toEqual([]);
    const report = await todayReport(db);
    expect(report.chats).toBe(1);
    expect(report.lines[0]).toMatchObject({ tag: "Reso", riga: expect.stringContaining("8 buste"), serve_fede: true });
  });

  it("legge nome e indirizzo di consegna da Stripe", () => {
    expect(
      shipTo({
        collected_information: { shipping_details: { name: "Mario Rossi", address: { line1: "Via Roma 1", postal_code: "00100", city: "Roma", country: "IT" } } },
      }),
    ).toBe("Mario Rossi, Via Roma 1, 00100 Roma, IT");
  });
});
