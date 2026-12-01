import { headers } from "next/headers";
import QRCode from "qrcode";
import { getDb } from "@/lib/db";
import { number } from "@/lib/format";
import { provaStats } from "@/lib/prova";
import { DEFAULT_WA_MESSAGE, dailyStats, getSettings, linkTarget, publicOrigin, qrStats, totalStats, whatsappWriters } from "@/lib/qr";
import { addQr, savePage } from "./actions";

// L'indirizzo dentro i QR: il dominio di Tipflow (JARVIS_PUBLIC_URL), oppure quello da cui si apre il pannello.
async function publicBase(): Promise<string> {
  const fromEnv = publicOrigin(process.env.JARVIS_PUBLIC_URL);
  if (fromEnv) return fromEnv;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const percent = (part: number, whole: number) => (whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`);

export default async function TestQr({ searchParams }: { searchParams: Promise<{ salvato?: string; errore?: string }> }) {
  const { salvato, errore } = await searchParams;
  const db = await getDb();
  const [settings, codes, totals, days, prova, wrote] = await Promise.all([
    getSettings(db), qrStats(db), totalStats(db), dailyStats(db), provaStats(db), whatsappWriters(db),
  ]);
  const stopped = Math.max(0, totals.whatsapp - wrote);
  const base = await publicBase();
  const provisional = !publicOrigin(process.env.JARVIS_PUBLIC_URL);
  const images = await Promise.all(
    codes.map(async (c) => {
      const url = `${base}/q/${c.code}`;
      // PNG grande per la stampa, con margine bianco.
      const png = await QRCode.toDataURL(url, { width: 1200, margin: 2, errorCorrectionLevel: "M" });
      const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
      return { url, png, svg: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
    }),
  );

  return (
    <>
      <h1>Test QR</h1>
      <p className="lead">Chi scansiona il QR sui pacchi, quanti ti scrivono, e la pagina dove arrivano.</p>

      {salvato && <div className="notice">Pagina salvata. È già online.</div>}
      {errore && <div className="notice bad">Codice non valido o già usato: solo lettere minuscole, numeri e trattini.</div>}

      <div className="tiles">
        <div className="tile">
          <div className="label">Scansioni</div>
          <div className="value">{number(totals.scans)}</div>
          <div className="hint">volte che il QR è stato aperto</div>
        </div>
        <div className="tile">
          <div className="label">Persone diverse</div>
          <div className="value">{number(totals.people)}</div>
          <div className="hint">telefoni diversi che hanno scansionato</div>
        </div>
        <div className="tile">
          <div className="label">Hanno toccato WhatsApp</div>
          <div className="value">{number(totals.whatsapp)}</div>
          <div className="hint">persone diverse, dal sito e dalla pagina del QR</div>
        </div>
        <a href="/clienti" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Ti hanno scritto davvero</div>
          <div className="value">{number(wrote)}</div>
          <div className="hint">
            {totals.whatsapp > 0 ? <>circa {number(stopped)} si sono fermati prima di scrivere</> : "numeri diversi nella chat WhatsApp"}
          </div>
        </a>
        <a href="/campioni" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Indice di apprezzamento</div>
          <div className="value">{percent(prova.booked, prova.people)}</div>
          <div className="hint">di chi scansiona, quanti prenotano il lancio (vedi Campioni)</div>
        </a>
      </div>

      <h2>I tuoi QR</h2>
      {provisional && (
        <div className="notice bad">
          Prima di stampare: questi QR usano l&apos;indirizzo provvisorio <b>{base}</b>. Quando hai il dominio, impostalo
          su Vercel nella variabile JARVIS_PUBLIC_URL e i QR qui si aggiornano.
        </div>
      )}
      <div className="grid">
        {codes.map((c, i) => (
          <div key={c.code} className="card">
            <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={images[i].svg} alt={`QR ${c.label}`} className="qr-img" />
              <div>
                <h3>{c.label}</h3>
                <div className="meta">{images[i].url}</div>
                <div className="meta" style={{ marginTop: 8 }}>
                  {number(c.scans)} scansioni · {number(c.people)} persone · {number(c.whatsapp)} WhatsApp ·{" "}
                  {number(c.instagram)} Instagram · {number(c.sito)} sito
                </div>
                <div className="actions">
                  <a className="btn primary" href={images[i].png} download={`tipflow-qr-${c.code}.png`}>Scarica PNG</a>
                  <a className="btn" href={images[i].svg} download={`tipflow-qr-${c.code}.svg`}>SVG per la tipografia</a>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <details>
        <summary>Aggiungi un QR per un altro lotto di pacchi</summary>
        <form action={addQr} className="card form-grid" style={{ marginTop: 12 }}>
          <label>
            Codice (finisce nel QR, corto)
            <input className="field" name="code" placeholder="p2" pattern="[a-z0-9\-]{1,20}" required />
          </label>
          <label>
            Nome per te
            <input className="field" name="label" placeholder="Pacchi del negozio di Marco" required />
          </label>
          <div className="actions">
            <button className="btn">Crea QR</button>
          </div>
        </form>
      </details>

      <h2>Ultimi 14 giorni</h2>
      {days.length === 0 ? (
        <div className="empty">Ancora nessuna scansione.</div>
      ) : (
        <div className="scroll card">
          <table>
            <thead>
              <tr><th>Giorno</th><th className="num">Scansioni</th><th className="num">Persone</th><th className="num">WhatsApp</th></tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day}>
                  <td>{new Date(`${d.day}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" })}</td>
                  <td className="num">{number(d.scans)}</td>
                  <td className="num">{number(d.people)}</td>
                  <td className="num">{number(d.whatsapp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>La pagina dove porta il QR</h2>
      <p className="meta">
        Chi scansiona trova voto, &quot;Prenota il lancio&quot; e &quot;Passalo a un amico&quot; (risultati in Campioni). Qui cambi
        contatti e prezzo: il QR stampato resta lo stesso. WhatsApp e Instagram compaiono solo se li compili.{" "}
        <a href="/tipflow?da=p1" target="_blank">Apri la pagina</a>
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
          Prezzo della busta, in euro (anche sul sito)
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
        <label>
          Link di pagamento con carta (Stripe), facoltativo: sul sito compare il pulsante &quot;Paga con carta&quot;
          <input className="field" name="stripe" defaultValue={settings.stripe} placeholder="https://buy.stripe.com/..." inputMode="url" />
        </label>
        <div className="actions">
          <button className="btn primary">Salva la pagina</button>
          {!linkTarget("whatsapp", settings) && <span className="working">Manca il numero WhatsApp: sul sito e sulla pagina del QR non c&apos;è ancora il contatto.</span>}
        </div>
      </form>
    </>
  );
}
