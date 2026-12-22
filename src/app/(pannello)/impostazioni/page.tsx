import Link from "next/link";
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
          Email per &quot;Parla con noi&quot; (finché è vuota il pulsante Email sul sito dice &quot;In arrivo&quot;)
          <input className="field" name="email" defaultValue={settings.email} placeholder="ciao@tipflowfilters.com" inputMode="email" />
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
          <input className="field" name="prezzo" defaultValue={settings.prezzo} inputMode="decimal" placeholder="18,90" />
        </label>
        <label>
          Prezzo in franchi, per chi visita dalla Svizzera
          <input className="field" name="prezzo_chf" defaultValue={settings.prezzo_chf} inputMode="decimal" placeholder="18.90" />
        </label>
        <label>
          Filtri nella busta
          <input className="field" name="pezzi" defaultValue={settings.pezzi} inputMode="numeric" placeholder="100" />
        </label>
        <label>
          Link Stripe per l&apos;Italia (consegna 4,50 €): sul sito compare il pulsante &quot;Acquista&quot;
          <input className="field" name="stripe" defaultValue={settings.stripe} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <label>
          Link Stripe per il resto d&apos;Europa, in euro (consegna 7,99 €)
          <input className="field" name="stripe_eu" defaultValue={settings.stripe_eu} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <label>
          Link Stripe per la Svizzera, in franchi (consegna CHF 4.50)
          <input className="field" name="stripe_chf" defaultValue={settings.stripe_chf} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <p className="meta">Da 2 buste in su la consegna è gratis: per ogni zona un Payment Link senza spedizione, con quantità minima 2. L&apos;agente della chat lo manda a chi ne prende 2 o più; se manca, manda il link normale (con spedizione).</p>
        <label>
          Link Stripe Italia da 2 buste in su (consegna gratis)
          <input className="field" name="stripe_2" defaultValue={settings.stripe_2} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <label>
          Link Stripe resto d&apos;Europa da 2 buste in su (consegna gratis)
          <input className="field" name="stripe_eu_2" defaultValue={settings.stripe_eu_2} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <label>
          Link Stripe Svizzera da 2 buste in su, in franchi (consegna gratis)
          <input className="field" name="stripe_chf_2" defaultValue={settings.stripe_chf_2} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <p className="meta">Sconto quantità (solo se il cliente lo chiede a Franco, mai sul sito): da 8 a 19 buste 17 € a busta (8 = 136 €, 10 = 170 €), consegna gratis. Per ogni zona un Payment Link a 17 € (CHF 17) a busta, senza spedizione, quantità da 8 a 19. Da 20 buste Franco manda il cliente su WhatsApp.</p>
        <label>
          Link Stripe Italia sconto quantità (8-19 buste)
          <input className="field" name="stripe_5" defaultValue={settings.stripe_5} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <label>
          Link Stripe resto d&apos;Europa sconto quantità (8-19 buste)
          <input className="field" name="stripe_eu_5" defaultValue={settings.stripe_eu_5} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <label>
          Link Stripe Svizzera sconto quantità, in franchi (8-19 buste)
          <input className="field" name="stripe_chf_5" defaultValue={settings.stripe_chf_5} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <div className="actions">
          <button className="btn primary">Salva</button>
          {!linkTarget("whatsapp", settings) && <span className="working">Manca il numero WhatsApp: sul sito e sulla pagina del QR non c&apos;è ancora il contatto.</span>}
        </div>
      </form>

      <h2 id="font">Font del sito</h2>
      <p className="meta">Prova i font di titoli, menu e testo con l&apos;anteprima del sito accanto, poi salva: va online subito.</p>
      <p><Link href="/impostazioni/font" className="btn">Cambia i font</Link></p>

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
