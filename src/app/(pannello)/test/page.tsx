import { headers } from "next/headers";
import QRCode from "qrcode";
import { getDb } from "@/lib/db";
import { number, plural, when } from "@/lib/format";
import { contactHref, listComments, listWaitlist, provaStats } from "@/lib/prova";
import { dailyStats, getSettings, publicOrigin, qrStats, totalStats, whatsappWriters } from "@/lib/qr";
import { addQr } from "./actions";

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
const EMOJI = ["😕", "😐", "🙂", "😃", "🔥"];

// Test mercato: tutto quello che succede dopo la scansione del QR (prima erano Test QR e Campioni).
export default async function TestMercato({ searchParams }: { searchParams: Promise<{ errore?: string }> }) {
  const { errore } = await searchParams;
  const db = await getDb();
  const [settings, codes, totals, days, prova, wrote, waitlist, comments] = await Promise.all([
    getSettings(db), qrStats(db), totalStats(db), dailyStats(db), provaStats(db), whatsappWriters(db), listWaitlist(db), listComments(db),
  ]);
  const price = Number(settings.prezzo.replace(",", ".")) || 18.9;
  const maxRating = Math.max(1, ...prova.ratings);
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
      <h1>Test mercato</h1>
      <p className="lead">
        Chi scansiona il QR, che voto dà, chi tocca WhatsApp e chi ti scrive davvero.{" "}
        <a href="/tipflow?da=p1" target="_blank">Apri la pagina del QR</a>
      </p>

      {errore && <div className="notice bad">Codice non valido o già usato: solo lettere minuscole, numeri e trattini.</div>}

      <div className="tiles">
        <div className="tile">
          <div className="label">Scansioni</div>
          <div className="value">{number(totals.scans)}</div>
          <div className="hint">{plural(totals.people, "persona diversa", "persone diverse")}</div>
        </div>
        <div className="tile">
          <div className="label">Voto medio</div>
          <div className="value">{prova.average == null ? "–" : prova.average.toFixed(1).replace(".", ",")}</div>
          <div className="hint">su 5 · {plural(prova.votes, "voto", "voti")}</div>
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
        <a href="#attesa" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Lista d&apos;attesa</div>
          <div className="value">{number(prova.booked)}</div>
          <div className="hint">{plural(prova.bags, "busta", "buste")} · circa {number(prova.bags * price)} €</div>
        </a>
        <div className="tile">
          <div className="label">Indice di apprezzamento</div>
          <div className="value">{percent(prova.booked, prova.people)}</div>
          <div className="hint">di chi scansiona, quanti si mettono in lista</div>
        </div>
      </div>

      <h2>Voti</h2>
      {prova.votes === 0 ? (
        <div className="empty">Ancora nessun voto.</div>
      ) : (
        <div className="card">
          {[5, 4, 3, 2, 1].map((r) => (
            <div key={r} className="bar-row">
              <span className="bar-emoji">{EMOJI[r - 1]}</span>
              <div className="bar"><div style={{ width: `${(prova.ratings[r - 1] / maxRating) * 100}%` }} /></div>
              <span className="bar-n">{prova.ratings[r - 1]}</span>
            </div>
          ))}
        </div>
      )}

      <h2>Cosa dicono</h2>
      {comments.length === 0 ? (
        <div className="empty">Ancora nessun commento.</div>
      ) : (
        comments.map((c, i) => (
          <div key={i} className="card">
            <div>{EMOJI[c.rating - 1]} {c.comment}</div>
            <div className="meta">{when(c.updated_at)}{c.lang === "en" ? " · in inglese" : ""}</div>
          </div>
        ))
      )}

      <h2 id="attesa">Lista d&apos;attesa</h2>
      <p className="meta">Chi ha lasciato nome e contatto con &quot;Avvisami&quot;. Nessuno ha pagato: quando apri le vendite, scrivi a loro per primi.</p>
      {waitlist.length === 0 ? (
        <div className="empty">Ancora nessuno in lista.</div>
      ) : (
        <div className="scroll card">
          <table>
            <thead>
              <tr><th>Nome</th><th>Contatto</th><th className="num">Buste</th><th>Quando</th></tr>
            </thead>
            <tbody>
              {waitlist.map((w) => (
                <tr key={w.id}>
                  <td>{w.name}{w.lang === "en" ? " (EN)" : ""}</td>
                  <td><a href={contactHref(w)} target="_blank" rel="noopener">{w.contact_kind === "email" ? w.contact : `+${w.contact}`}</a></td>
                  <td className="num">{w.bags}</td>
                  <td>{when(w.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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

      <h2 id="qr">I tuoi QR</h2>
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

    </>
  );
}
