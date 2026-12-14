import { isRunnable } from "@/agents";
import { runNow } from "@/app/(pannello)/actions";
import { RunButton } from "@/components/RunButton";
import { getDb } from "@/lib/db";
import { number, when } from "@/lib/format";
import { DEFAULT_WA_MESSAGE, getSettings, linkTarget } from "@/lib/qr";
import { countTestData, lastBackup } from "@/lib/reset";
import { listAgents } from "@/lib/repo";
import { resetData, savePage } from "./actions";

// "Fai girare ora" parte da questa pagina: all'agente servono fino a 5 minuti.
export const maxDuration = 300;

export default async function Impostazioni({
  searchParams,
}: {
  searchParams: Promise<{ salvato?: string; esito?: string; messaggio?: string; azzera?: string; azzerati?: string }>;
}) {
  const { salvato, esito, messaggio, azzera, azzerati } = await searchParams;
  const db = await getDb();
  const [settings, agents, counts, backup] = await Promise.all([getSettings(db), listAgents(db), countTestData(db), lastBackup(db)]);
  const departments = [...new Set(agents.map((a) => a.department))];

  return (
    <>
      <h1>Impostazioni</h1>
      <p className="lead">Prezzi e contatti del sito, gli agenti e i dati del test.</p>

      <h2 id="sito">Sito e pagina del QR</h2>
      {salvato && <div className="notice">Salvato. È già online.</div>}
      <p className="meta">
        Valgono per il sito e per la pagina del QR: il QR stampato resta lo stesso. WhatsApp e Instagram compaiono solo se li compili.
      </p>
      <form action={savePage} className="card form-grid">
        <label>
          Numero WhatsApp
          <input className="field" name="whatsapp" defaultValue={settings.whatsapp} placeholder="+39 333 1234567" inputMode="tel" />
        </label>
        <label>
          Messaggio già scritto su WhatsApp (basta premere invio)
          <textarea name="messaggio_whatsapp" defaultValue={settings.messaggio_whatsapp} placeholder={DEFAULT_WA_MESSAGE.it} />
        </label>
        <label>
          Lo stesso messaggio in inglese, per chi visita in inglese
          <textarea name="messaggio_whatsapp_en" defaultValue={settings.messaggio_whatsapp_en} placeholder={DEFAULT_WA_MESSAGE.en} />
        </label>
        <label>
          Instagram
          <input className="field" name="instagram" defaultValue={settings.instagram} placeholder="@tipflow" />
        </label>
        <label>
          Sito
          <input className="field" name="sito" defaultValue={settings.sito} placeholder="tipflowfilters.com" />
        </label>
        <label>
          Prezzo della busta, in euro
          <input className="field" name="prezzo" defaultValue={settings.prezzo} inputMode="decimal" placeholder="20" />
        </label>
        <label>
          Prezzo in franchi, per chi visita dalla Svizzera
          <input className="field" name="prezzo_chf" defaultValue={settings.prezzo_chf} inputMode="decimal" placeholder="25" />
        </label>
        <label>
          Filtri nella busta
          <input className="field" name="pezzi" defaultValue={settings.pezzi} inputMode="numeric" placeholder="100" />
        </label>
        <p className="meta">
          Pagamenti: sul sito, sotto WhatsApp, compare un pulsante per ogni link che compili. Chi visita dalla Svizzera vede i link in
          franchi, se ne metti almeno uno; altrimenti quelli in euro.
        </p>
        <label>
          Satispay (link con l&apos;importo, solo euro)
          <input className="field" name="satispay" defaultValue={settings.satispay} placeholder="link da Satispay > Condividi importo" inputMode="url" />
        </label>
        <label>
          Revolut in euro
          <input className="field" name="revolut" defaultValue={settings.revolut} placeholder="https://revolut.me/..." inputMode="url" />
        </label>
        <label>
          PayPal in euro
          <input className="field" name="paypal" defaultValue={settings.paypal} placeholder="https://paypal.me/nome/20EUR" inputMode="url" />
        </label>
        <label>
          Revolut in franchi (Svizzera)
          <input className="field" name="revolut_chf" defaultValue={settings.revolut_chf} placeholder="https://revolut.me/..." inputMode="url" />
        </label>
        <label>
          PayPal in franchi (Svizzera)
          <input className="field" name="paypal_chf" defaultValue={settings.paypal_chf} placeholder="https://paypal.me/nome/25CHF" inputMode="url" />
        </label>
        <label>
          Carta (Stripe), per più avanti: euro
          <input className="field" name="stripe" defaultValue={settings.stripe} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <label>
          Carta (Stripe), per più avanti: franchi
          <input className="field" name="stripe_chf" defaultValue={settings.stripe_chf} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <div className="actions">
          <button className="btn primary">Salva</button>
          {!linkTarget("whatsapp", settings) && <span className="working">Manca il numero WhatsApp: sul sito e sulla pagina del QR non c&apos;è ancora il contatto.</span>}
        </div>
      </form>

      <h2 id="squadra">La squadra</h2>
      <p className="meta">Ogni agente al suo posto. Quelli del lancio partono subito, quelli della gestione si accendono con i primi ordini.</p>
      {messaggio && <div className={`notice ${esito === "errore" ? "bad" : ""}`}>{messaggio}</div>}
      {departments.map((dep) => (
        <section key={dep}>
          <h3>{dep}</h3>
          <div className="grid">
            {agents
              .filter((a) => a.department === dep)
              .map((a) => (
                <div key={a.id} className="card">
                  <h3>{a.name}</h3>
                  <div className="meta">
                    <span className={`pill ${a.status.replace(" ", "-")}`}>{a.status}</span> ·{" "}
                    {a.kind === "agente" ? "Agente (Claude)" : "Automazione senza AI"}
                    {a.pending_tasks > 0 && <> · {a.pending_tasks} da decidere</>}
                  </div>
                  <p>{a.description}</p>
                  <div className="meta">
                    Ultimo giro: {when(a.last_run_at)}
                    {a.last_run_status && <> · {a.last_run_status}</>}
                  </div>
                  {a.last_run_summary && <div className="meta">{a.last_run_summary}</div>}
                  {a.status === "acceso" && isRunnable(a.id) && (
                    <form action={runNow} className="actions">
                      <input type="hidden" name="agent" value={a.id} />
                      <RunButton />
                    </form>
                  )}
                </div>
              ))}
          </div>
        </section>
      ))}

      <h2 id="dati">Dati del test</h2>
      {azzerati && <div className="notice">Fatto: {number(Number(azzerati))} righe azzerate. La copia è qui sotto.</div>}
      {azzera === "manca" && <div className="notice bad">Niente azzerato: scrivi AZZERA nel campo per confermare.</div>}
      <p className="meta">
        Ora ci sono {number(counts.visits)} tra scansioni e tocchi, {number(counts.feedback)} voti, {number(counts.waitlist)} in lista
        d&apos;attesa e {number(counts.shares)} condivisioni. Impostazioni, QR, clienti, ordini e magazzino non si toccano. Le visite da un
        telefono già entrato in Jarvis non si contano.
      </p>
      <div className="card">
        <div className="actions">
          <a className="btn" href="/impostazioni/backup">Scarica i dati di adesso</a>
          {backup && (
            <a className="btn" href={`/impostazioni/backup?copia=${backup.id}`}>Scarica l&apos;ultima copia ({when(backup.created_at)})</a>
          )}
        </div>
        <form action={resetData} className="form-grid" style={{ marginTop: 16 }}>
          <label>
            Per ripartire da zero scrivi AZZERA. Prima viene salvata una copia di tutto.
            <input className="field" name="conferma" placeholder="AZZERA" autoComplete="off" autoCapitalize="characters" />
          </label>
          <div className="actions">
            <button className="btn danger">Azzera i dati del test</button>
          </div>
        </form>
      </div>
    </>
  );
}
