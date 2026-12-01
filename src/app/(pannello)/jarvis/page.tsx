import Link from "next/link";
import { decide } from "@/app/(pannello)/actions";
import { Markdown } from "@/components/Markdown";
import { getDb } from "@/lib/db";
import { dollars, greeting, number, plural, when } from "@/lib/format";
import { provaStats } from "@/lib/prova";
import { listAgents, listStock, listTasks, todayStats, type TaskStatus } from "@/lib/repo";

const TABS: { status: TaskStatus; label: string }[] = [
  { status: "da decidere", label: "Da decidere" },
  { status: "approvato", label: "Approvati" },
  { status: "rifiutato", label: "Rifiutati" },
];

// Oggi: i numeri del giorno e, sotto, tutto quello che aspetta il sì o il no di fede.
export default async function Oggi({ searchParams }: { searchParams: Promise<{ stato?: string }> }) {
  const { stato } = await searchParams;
  const current = TABS.find((t) => t.status === stato)?.status ?? "da decidere";
  const db = await getDb();
  const [stats, tasks, agents, stock, prova] = await Promise.all([
    todayStats(db), listTasks(db, current), listAgents(db), listStock(db), provaStats(db),
  ]);
  const filters = stock.find((s) => s.item === "filtro")?.quantity ?? 0;
  const working = agents.filter((a) => a.status === "acceso").length;

  return (
    <>
      <h1>{greeting()} fede.</h1>
      <p className="lead">
        {stats.pending === 0
          ? "Non c'è niente che aspetta te."
          : stats.pending === 1
            ? "C'è una cosa che aspetta il tuo sì o il tuo no."
            : `Ci sono ${stats.pending} cose che aspettano il tuo sì o il tuo no.`}
      </p>

      <div className="tiles">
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

      <h2 id="da-fare">I tuoi da fare</h2>
      <div className="tabs">
        {TABS.map((t) => (
          <Link key={t.status} href={`/jarvis?stato=${encodeURIComponent(t.status)}#da-fare`} className={t.status === current ? "on" : undefined}>
            {t.label}
          </Link>
        ))}
      </div>

      {tasks.length === 0 && (
        <div className="empty">
          {current === "da decidere" ? "Niente da decidere." : "Qui non c'è niente."}
        </div>
      )}

      {tasks.map((t) => (
        <article key={t.id} id={`compito-${t.id}`} className="card">
          <h3>{t.title}</h3>
          <div className="meta">
            <span className={`pill ${t.status.replace(" ", "-")}`}>{t.status}</span> · {t.agent_name} · {when(t.created_at)}
            {t.decided_at && <> · deciso {when(t.decided_at)}</>}
          </div>
          {t.note && <p className="meta">La tua nota: {t.note}</p>}

          <details open={t.status === "da decidere"}>
            <summary>Leggi la proposta</summary>
            <Markdown text={t.body} />
          </details>

          {t.status === "da decidere" && (
            <form action={decide}>
              <input type="hidden" name="id" value={t.id} />
              <textarea name="note" placeholder="Una nota per l'agente (facoltativa): cosa cambiare, cosa ti piace..." />
              <div className="actions">
                <button className="btn primary" name="decision" value="approvato">Approva</button>
                <button className="btn danger" name="decision" value="rifiutato">Rifiuta</button>
              </div>
            </form>
          )}
        </article>
      ))}
    </>
  );
}
