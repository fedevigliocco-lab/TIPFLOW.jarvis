import { headers } from "next/headers";
import QRCode from "qrcode";
import { getDb } from "@/lib/db";
import { euro, number, plural, when } from "@/lib/format";
import { apprezzamento, giftsUsed, listEmails, listSales, salesStats, siteStats, writerStats } from "@/lib/mercato";
import { contactHref, listComments, listWaitlist, provaStats } from "@/lib/prova";
import { dailyStats, getSettings, publicOrigin, qrStats, totalStats } from "@/lib/qr";
import { listReviews } from "@/lib/recensioni";
import { addQr, addSale, reviewAction, toggleReviewsOnSite } from "./actions";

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
const chf = (cents: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "CHF", useGrouping: "always" }).format(cents / 100);
const VERIFICA: Record<string, string> = {
  campione: "✓ verificata: ha scansionato il QR",
  acquisto: "✓ verificata: ha comprato",
  nessuna: "non verificata",
};
const FONTE: Record<string, string> = { qr: "Pagina del QR", sito: "Sito", stripe: "Ha comprato (Stripe)", lista: "Vecchia lista d'attesa" };

// Test mercato: i numeri scelti da fede (19 dic 2026): scansioni, voto medio, solo sito, vendite, chi ha scritto,
// indice di apprezzamento, email raccolte. Sotto: voti, commenti, vendite, email, giorni, QR.
export default async function TestMercato({ searchParams }: { searchParams: Promise<{ errore?: string }> }) {
  const { errore } = await searchParams;
  const db = await getDb();
  const [codes, totals, days, prova, waitlist, comments, site, writers, sales, saleList, index, emails] = await Promise.all([
    qrStats(db), totalStats(db), dailyStats(db), provaStats(db), listWaitlist(db), listComments(db),
    siteStats(db), writerStats(db), salesStats(db), listSales(db), apprezzamento(db), listEmails(db),
  ]);
  const [gifts, reviews, settings] = await Promise.all([giftsUsed(db), listReviews(db), getSettings(db)]);
  const reviewsOnSite = settings.recensioni_sito === "1";
  const approved = reviews.filter((r) => r.approvata).length;
  const maxRating = Math.max(1, ...prova.ratings);
  const stripeConnected = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
  const incasso = [sales.eur > 0 && euro(sales.eur), sales.chf > 0 && chf(sales.chf)].filter(Boolean).join(" + ") || "0 €";
  const emailsFrom = (f: string) => emails.filter((e) => e.fonte === f).length;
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
        Dal QR al pacco pagato: chi scansiona, che voto dà, chi arriva sul sito, chi compra e chi ti scrive.{" "}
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
          <div className="label">Solo sito</div>
          <div className="value">{number(site.siteOnly)}</div>
          <div className="hint">
            persone arrivate sul sito senza QR · {number(site.people)} in tutto · {site.buyTaps === 1 ? "1 ha" : `${number(site.buyTaps)} hanno`} toccato Acquista
          </div>
        </div>
        <a href="#vendite" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Vendite</div>
          <div className="value">{number(sales.count)}</div>
          <div className="hint">
            {stripeConnected || sales.count > 0
              ? <>{plural(sales.bags, "busta", "buste")} · {incasso}</>
              : "Stripe non ancora collegato: guida qui sotto"}
          </div>
        </a>
        <a href="/clienti" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Ti hanno scritto</div>
          <div className="value">{number(writers.total)}</div>
          <div className="hint">
            persone diverse nella chat del sito{writers.whatsapp > 0 ? <> · {number(writers.whatsapp)} su WhatsApp</> : null} · senza le tue prove
          </div>
        </a>
        <div className="tile">
          <div className="label">Indice di apprezzamento</div>
          <div className="value">{percent(index.engaged, index.scanners)}</div>
          <div className="hint">di chi scansiona, quanti poi vanno sul sito, scrivono o lasciano l&apos;email</div>
        </div>
        <a href="#email" className="tile" style={{ textDecoration: "none" }}>
          <div className="label">Email raccolte</div>
          <div className="value">{number(emails.length)}</div>
          <div className="hint">
            da ricontattare · {number(emailsFrom("qr"))} dal QR · {number(emailsFrom("stripe"))} da chi ha comprato ·{" "}
            {plural(gifts, "codice regalo usato", "codici regalo usati")}
          </div>
        </a>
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

      <h2 id="recensioni">Recensioni</h2>
      <p className="meta">
        Chi l&apos;ha provato lascia una recensione dalla pagina del QR o dal sito (link &quot;Lascia una recensione&quot; sotto Acquista,
        oppure <a href="/recensione" target="_blank">tipflowfilters.com/recensione</a>). Arrivano qui nascoste: sul sito compaiono solo
        quelle che approvi, e solo se accendi &quot;Mostra sul sito&quot;.
      </p>
      <div className="notice" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <span>
          Sul sito: <span className={`pill ${reviewsOnSite ? "acceso" : "spento"}`}>{reviewsOnSite ? "visibili" : "nascoste"}</span>{" "}
          · {plural(approved, "recensione approvata", "recensioni approvate")}
        </span>
        <form action={toggleReviewsOnSite}>
          <input type="hidden" name="mostra" value={reviewsOnSite ? "0" : "1"} />
          <button className={reviewsOnSite ? "btn" : "btn primary"}>{reviewsOnSite ? "Nascondi dal sito" : "Mostra sul sito"}</button>
        </form>
      </div>
      {reviews.length === 0 ? (
        <div className="empty">Ancora nessuna recensione.</div>
      ) : (
        reviews.map((r) => (
          <div key={r.id} className="card">
            <div>
              <b>{"★".repeat(r.rating)}</b><span style={{ opacity: 0.3 }}>{"★".repeat(5 - r.rating)}</span> · <b>{r.name}</b>{" "}
              <span className={`pill ${r.approvata ? "approvato" : "spento"}`}>{r.approvata ? "approvata" : "nascosta"}</span>{" "}
              <span className={`pill ${r.verifica === "nessuna" ? "da-decidere" : "acceso"}`}>{VERIFICA[r.verifica]}</span>
            </div>
            <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{r.body}</div>
            <div className="meta">
              {when(r.created_at)} · {r.fonte === "qr" ? "dalla pagina del QR" : "dal sito"}
              {r.code ? ` (QR ${r.code})` : ""}
              {r.email ? <> · <a href={`mailto:${r.email}`}>{r.email}</a></> : null}
              {r.lang === "en" ? " · in inglese" : ""}
            </div>
            <form action={reviewAction} className="actions">
              <input type="hidden" name="id" value={r.id} />
              {r.approvata ? (
                <button className="btn" name="azione" value="nascondi">Nascondi</button>
              ) : (
                <button className="btn primary" name="azione" value="approva">Approva per il sito</button>
              )}
              <button className="btn danger" name="azione" value="elimina">Elimina</button>
            </form>
          </div>
        ))
      )}

      <h2 id="vendite">Vendite</h2>
      {!stripeConnected && (
        <div className="notice">
          Per contare le vendite da sole, collega Stripe una volta: Stripe &gt; Sviluppatori &gt; Webhook &gt; Aggiungi destinazione,
          indirizzo <b>https://tipflowfilters.com/api/stripe</b>, evento <b>checkout.session.completed</b>. Poi copia il
          &quot;segreto di firma&quot; (whsec_...) su Vercel nella variabile <b>STRIPE_WEBHOOK_SECRET</b> e rifai il deploy.
        </div>
      )}
      {saleList.length === 0 ? (
        <div className="empty">Ancora nessuna vendita.</div>
      ) : (
        <div className="scroll card">
          <table>
            <thead>
              <tr><th>Quando</th><th className="num">Buste</th><th className="num">Pagato</th><th>Email</th><th>Paese</th><th>Regalo</th></tr>
            </thead>
            <tbody>
              {saleList.map((v) => (
                <tr key={v.id}>
                  <td>{when(v.created_at)}{v.manuale ? " · a mano" : ""}</td>
                  <td className="num">{v.bags}</td>
                  <td className="num">{v.currency === "chf" ? chf(v.amount_cents) : euro(v.amount_cents)}</td>
                  <td>{v.email ? <a href={`mailto:${v.email}`}>{v.email}</a> : "–"}</td>
                  <td>{v.country ?? "–"}</td>
                  <td>{v.codice ? <>🎁 5 sticker nel pacco · {v.codice}</> : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <details>
        <summary>Aggiungi a mano una vendita (es. pagamenti di prima del collegamento)</summary>
        <form action={addSale} className="card form-grid" style={{ marginTop: 12 }}>
          <label>
            Pagato (consegna compresa)
            <input className="field" name="amount" inputMode="decimal" placeholder="23,40" required />
          </label>
          <label>
            Valuta
            <select className="field" name="currency" defaultValue="eur">
              <option value="eur">Euro</option>
              <option value="chf">Franchi</option>
            </select>
          </label>
          <label>
            Buste
            <input className="field" name="bags" type="number" min={1} max={100} defaultValue={1} required />
          </label>
          <label>
            Email (facoltativa)
            <input className="field" name="email" type="email" placeholder="cliente@email.it" />
          </label>
          <label>
            Codice regalo (facoltativo)
            <input className="field" name="codice" placeholder="TIP-AB3CD" />
          </label>
          <div className="actions">
            <button className="btn">Aggiungi vendita</button>
          </div>
        </form>
      </details>

      <h2 id="email">Email raccolte</h2>
      <p className="meta">
        Chi l&apos;ha lasciata sulla pagina del QR (facoltativa, dopo il voto) e chi ha comprato su Stripe. Per scrivere a tutti:
        copia l&apos;elenco e incollalo in Ccn. Chi lascia l&apos;email sul QR scopre solo dopo il suo codice regalo (5 sticker gratis).
      </p>
      <div className="notice">
        Perché il codice arrivi con l&apos;ordine: in ogni Payment Link di Stripe, Modifica &gt; Opzioni avanzate &gt; Aggiungi campo
        personalizzato, tipo Testo, etichetta <b>Codice regalo</b>, facoltativo. Le vendite con un codice qui sopra mostrano
        &quot;5 sticker nel pacco&quot;.
      </div>
      {emails.length === 0 ? (
        <div className="empty">Ancora nessuna email.</div>
      ) : (
        <>
          <div className="scroll card">
            <table>
              <thead>
                <tr><th>Email</th><th>Codice regalo</th><th>Da dove</th><th>Quando</th></tr>
              </thead>
              <tbody>
                {emails.map((e) => (
                  <tr key={e.email}>
                    <td><a href={`mailto:${e.email}`}>{e.email}</a>{e.lang === "en" ? " (EN)" : ""}</td>
                    <td>{e.codice ?? "–"}</td>
                    <td>{FONTE[e.fonte] ?? e.fonte}</td>
                    <td>{when(e.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <details>
            <summary>Copia tutte le email</summary>
            <textarea className="field" readOnly rows={3} style={{ width: "100%", marginTop: 8 }} defaultValue={emails.map((e) => e.email).join(", ")} />
          </details>
        </>
      )}

      {waitlist.length > 0 && (
        <>
          <h2 id="attesa">Lista d&apos;attesa</h2>
          <p className="meta">Chi aveva lasciato nome e contatto con &quot;Avvisami&quot; (modulo tolto dal sito).</p>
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
        </>
      )}

      <h2>Ultimi 14 giorni</h2>
      {days.length === 0 ? (
        <div className="empty">Ancora nessuna visita.</div>
      ) : (
        <div className="scroll card">
          <table>
            <thead>
              <tr><th>Giorno</th><th className="num">Scansioni</th><th className="num">Persone</th><th className="num">Sul sito</th><th className="num">Acquista</th></tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day}>
                  <td>{new Date(`${d.day}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" })}</td>
                  <td className="num">{number(d.scans)}</td>
                  <td className="num">{number(d.people)}</td>
                  <td className="num">{number(d.sito)}</td>
                  <td className="num">{number(d.acquista)}</td>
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
