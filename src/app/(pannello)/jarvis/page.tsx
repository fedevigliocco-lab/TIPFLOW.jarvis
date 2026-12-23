import Link from "next/link";
import { answerCase, decide, letFranco } from "@/app/(pannello)/actions";
import { HELP_TASK, ORDER_TASK } from "@/agents/assistenza";
import { refreshSummaries } from "@/agents/jarvis";
import { RunButton } from "@/components/RunButton";
import { getDb } from "@/lib/db";
import { dollars, greeting, number, plural, when } from "@/lib/format";
import { provaStats } from "@/lib/prova";
import { staleChats, todayReport } from "@/lib/resoconto";
import { listAgents, listStock, listTasks, todayStats, type Task } from "@/lib/repo";
import { SALE_TASK } from "@/lib/mercato";

const chatHref = (phone: string) => `/clienti?tel=${encodeURIComponent(phone)}#chat`;

// Le righe del resoconto si rifanno solo per le chat cambiate; se Claude è lento la pagina non aspetta oltre 12 secondi.
async function freshSummaries() {
  const db = await getDb();
  const phones = await staleChats(db);
  if (phones.length === 0 || !process.env.ANTHROPIC_API_KEY) return;
  await Promise.race([refreshSummaries(db, phones).catch(() => {}), new Promise((r) => setTimeout(r, 12_000))]);
}

// Un caso per fede: la frase corta in alto, sotto solo i pulsanti che fanno davvero qualcosa.
function Caso({ t, errore }: { t: Task; errore?: string }) {
  const phone = (t.payload as { phone?: string } | null)?.phone;
  const text = t.breve ?? t.title.replace(/^(\[Prova\] )?Cliente: /, "$1");
  return (
    <article id={`caso-${t.id}`} className="card caso">
      <p className="caso-text">{text}</p>
      <div className="meta">
        {when(t.created_at)}
        {phone && <> · <Link href={chatHref(phone)}>Apri la chat</Link></>}
      </div>

      {(t.kind === ORDER_TASK || t.kind === SALE_TASK) && (
        <form action={decide} className="caso-form">
          <input type="hidden" name="id" value={t.id} />
          <input name="note" placeholder="Tracking (facoltativo)" className="caso-input" />
          <div className="actions">
            <button className="btn primary" name="decision" value="approvato">Spedito</button>
            {t.kind === ORDER_TASK && <button className="btn ghost" name="decision" value="rifiutato">Annulla ordine</button>}
          </div>
        </form>
      )}

      {t.kind === HELP_TASK && (
        <>
          <form action={answerCase} className="caso-form">
            <input type="hidden" name="id" value={t.id} />
            <textarea name="testo" required rows={2} placeholder="Cosa gli rispondiamo? Bastano due parole, il messaggio lo scrive Jarvis." />
            <label className="caso-check">
              <input type="checkbox" name="regola" /> Vale da ora per tutti: Franco lo farà da solo
            </label>
            {errore && <p className="caso-err">{errore}</p>}
            <div className="actions">
              <RunButton label="Rispondi" hint="Jarvis scrive al cliente…" />
            </div>
          </form>
          <form action={letFranco}>
            <input type="hidden" name="id" value={t.id} />
            <button className="btn ghost small">Ci pensa Franco</button>
          </form>
        </>
      )}

      {t.kind !== ORDER_TASK && t.kind !== SALE_TASK && t.kind !== HELP_TASK && (
        <form action={decide} className="caso-form">
          <input type="hidden" name="id" value={t.id} />
          <details>
            <summary>Leggi</summary>
            <pre className="caso-body">{t.body}</pre>
          </details>
          <div className="actions">
            <button className="btn primary" name="decision" value="approvato">Va bene</button>
            <button className="btn ghost" name="decision" value="rifiutato">Scarta</button>
          </div>
        </form>
      )}
    </article>
  );
}

// Oggi, pilota automatico: in alto solo quello che serve a fede, sotto cosa ha fatto Franco oggi.
export default async function Oggi({ searchParams }: { searchParams: Promise<{ errore?: string; caso?: string; fatto?: string }> }) {
  const { errore, caso, fatto } = await searchParams;
  await freshSummaries();
  const db = await getDb();
  const [stats, tasks, agents, stock, prova, report] = await Promise.all([
    todayStats(db), listTasks(db, "da decidere"), listAgents(db), listStock(db), provaStats(db), todayReport(db),
  ]);
  const filters = stock.find((s) => s.item === "filtro")?.quantity ?? 0;
  const working = agents.filter((a) => a.status === "acceso").length;
  const cases = [...tasks].reverse(); // il più vecchio in alto

  return (
    <>
      <h1>{greeting()} fede.</h1>
      <p className="lead">
        {cases.length === 0 ? "Tutto ok: nessuna decisione per te." : `Serve te per ${plural(cases.length, "cosa", "cose")}.`}
        {fatto && " Fatto, mandato al cliente."}
      </p>

      {cases.length > 0 && (
        <section>
          <h2 id="serve-te">Serve te</h2>
          {cases.map((t) => (
            <Caso key={t.id} t={t} errore={caso === String(t.id) ? errore : undefined} />
          ))}
        </section>
      )}

      <h2 id="resoconto">Fatto da Franco oggi</h2>
      <div className="card">
        <div className="rep-head">
          {plural(report.chats, "chat", "chat")} · {plural(report.sales, "vendita", "vendite")}
          {report.bags > 0 && ` (${plural(report.bags, "busta", "buste")})`}
          {report.codes > 0 && ` · ${plural(report.codes, "codice sconto", "codici sconto")}`}
        </div>
        {report.lines.length === 0 && <p className="meta">Nessuna chat oggi.</p>}
        {report.lines.map((l) => (
          <Link key={l.phone} href={chatHref(l.phone)} className="rep-row">
            <span className={`rep-tag t-${l.tag.toLowerCase()}`}>{l.tag}</span>
            <span className="rep-text">{l.riga}</span>
            {l.serve_fede && <span className="rep-you">serve te</span>}
          </Link>
        ))}
      </div>

      <details className="rep-rules">
        <summary>Quando Franco ti chiama</summary>
        <p className="meta">
          Ordini da spedire, reclami e rimborsi, rivenditori e ordini da 20 buste, domande a cui non sa rispondere, clienti molto arrabbiati.
          Tutto il resto lo fa da solo. Le regole che aggiungi rispondendo sono in Clienti, Istruzioni in più.
        </p>
      </details>

      <div className="tiles" style={{ marginTop: 24 }}>
        <Link href="/test" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Scansioni del QR</div>
          <div className="value">{number(prova.scans)}</div>
          <div className="hint">{plural(prova.people, "persona diversa", "persone diverse")}</div>
        </Link>
        <Link href="/magazzino" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Filtri in magazzino</div>
          <div className="value">{number(filters)}</div>
          <div className="hint">Milano</div>
        </Link>
        <Link href="/impostazioni#squadra" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Agenti accesi</div>
          <div className="value">{working} / {agents.length}</div>
          <div className="hint">{plural(stats.runs, "giro", "giri")} oggi · {dollars(stats.costUsd)} di Claude</div>
        </Link>
      </div>
    </>
  );
}
