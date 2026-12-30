"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isRunnable, runAgent } from "@/agents";
import { onTaskDecided } from "@/agents/assistenza";
import { resolveCase } from "@/agents/jarvis";
import { archiveConversation } from "@/lib/clienti";
import { getDb } from "@/lib/db";
import { decideTask, getTask } from "@/lib/repo";

export async function decide(formData: FormData) {
  const id = Number(formData.get("id"));
  const decision = formData.get("decision");
  if (!Number.isInteger(id) || (decision !== "approvato" && decision !== "rifiutato")) return;
  const db = await getDb();
  const note = String(formData.get("note") ?? "");
  if (await decideTask(db, id, decision, note)) {
    const task = await getTask(db, id);
    if (task) await onTaskDecided(db, task, decision, note);
  }
  revalidatePath("/", "layout");
}

export async function runNow(formData: FormData) {
  const id = String(formData.get("agent") ?? "");
  if (!isRunnable(id)) return;
  const result = await runAgent(await getDb(), id);
  revalidatePath("/", "layout");
  const params = new URLSearchParams({ agente: id, esito: result.status, messaggio: result.summary });
  redirect(`/impostazioni?${params}#squadra`);
}

// fede risponde a un caso con due parole: Jarvis scrive il messaggio al cliente (e la regola, se spuntata).
export async function answerCase(formData: FormData) {
  const id = Number(formData.get("id"));
  const words = String(formData.get("testo") ?? "").trim().slice(0, 2000);
  if (!Number.isInteger(id) || !words) redirect("/jarvis");
  const result = await resolveCase(await getDb(), id, words, { rule: formData.get("regola") === "on" });
  revalidatePath("/", "layout");
  redirect(result.ok ? "/jarvis?fatto=1" : `/jarvis?${new URLSearchParams({ errore: result.error, caso: String(id) })}#caso-${id}`);
}

// "Ci pensa Franco": il caso si chiude e la chat torna all'agente, anche se era in pausa.
export async function letFranco(formData: FormData) {
  const id = Number(formData.get("id"));
  const db = await getDb();
  const task = Number.isInteger(id) ? await getTask(db, id) : null;
  const phone = (task?.payload as { phone?: string } | null)?.phone;
  if (task && phone) await archiveConversation(db, phone);
  else if (task) await decideTask(db, id, "approvato", "Chiuso");
  revalidatePath("/", "layout");
  redirect("/jarvis");
}
