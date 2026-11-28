import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSettings, linkTarget } from "@/lib/qr";
import { bagPrice, formatPrice, type Currency } from "@/lib/valuta";
import { AgeGate } from "./AgeGate";
import { PrenotaForm } from "./PrenotaForm";

export type Lang = "it" | "en";

// Il sito vetrina di Tipflow: corto, e ogni blocco porta a scriverci su WhatsApp.
// Ordine: apertura, il brand, come si usa, come funziona (WhatsApp, pagamento, consegna), prezzo.
// Finché in Jarvis (Test QR) non c'è il numero WhatsApp, al posto del pulsante c'è "Prenota il lancio".
const T = {
  it: {
    other: { href: "/en", label: "EN" },
    kicker: "Filtri a carbone attivo",
    title: "Better tip.\nBetter flow.",
    lead: "Carbone attivo di cocco e bocchino integrato. Un tiro più pulito e fresco, in ogni rollata.",
    wa: "Scrivici su WhatsApp",
    book: "Prenota il lancio",
    brandKicker: "Il brand",
    brandTitle: "Street nell'anima.\nPreciso nel tiro.",
    brandText: "Tipflow nasce a Milano, da gente che rolla. Un solo prodotto, fatto bene, con il nostro tag stampato su ogni filtro.",
    tipsKicker: "Come si usa",
    rollLabel: "Arrotola fin qui",
    rollTip: "Bocchino",
    rollMix: "Miscela",
    tips: [
      ["Arrotola fino all'inizio del bocchino.", "Il bocchino resta fuori, dritto sulle labbra."],
      ["Miscela fine e compatta.", "Il tiro resta regolare e il carbone lavora su tutta la lunghezza."],
      ["Uno per rollata.", "È monouso: il prossimo è sempre nuovo."],
    ],
    specs: "6 mm × 39 mm · carbone attivo di cocco · monouso",
    howKicker: "Come funziona",
    how: [
      ["Scrivici", "Su WhatsApp: ci dici quante buste e dove te le mandiamo."],
      ["Paghi", "Con Satispay o Revolut, in due tocchi."],
      ["Ricevi", "Milano centro e Lugano: consegna garantita entro 5 giorni lavorativi, 1,50 €. Resto d'Italia: 3,99 €."],
    ],
    howCh: ["Ricevi", "Lugano e Milano centro: consegna garantita entro 5 giorni lavorativi, CHF 1.50."],
    pack: (n: string) => `Busta da ${n} filtri`,
    each: (v: string) => `${v} a filtro`,
    bookText: "Il numero WhatsApp arriva a breve. Lasciaci il contatto: ti scriviamo noi.",
    adults: "Solo maggiorenni (18+). Fumare nuoce gravemente alla salute. Nessun filtro rende sicuro il fumo.",
    privacy: "Usiamo il tuo contatto solo per risponderti. Per farlo cancellare basta chiedercelo.",
  },
  en: {
    other: { href: "/", label: "IT" },
    kicker: "Activated carbon filters",
    title: "Better tip.\nBetter flow.",
    lead: "Coconut activated carbon and a built-in tip. A cleaner, cooler draw in every roll.",
    wa: "Message us on WhatsApp",
    book: "Book the launch",
    brandKicker: "The brand",
    brandTitle: "Street at heart.\nPrecise on the draw.",
    brandText: "Tipflow was born in Milan, made by people who roll. One product, done right, with our tag printed on every filter.",
    tipsKicker: "How to use",
    rollLabel: "Roll up to here",
    rollTip: "Tip",
    rollMix: "Blend",
    tips: [
      ["Roll up to where the tip begins.", "The tip stays out, straight to your lips."],
      ["Fine, compact blend.", "The draw stays even and the carbon works along its full length."],
      ["One per roll.", "Single use: the next one is always fresh."],
    ],
    specs: "6 mm × 39 mm · coconut activated carbon · single use",
    howKicker: "How it works",
    how: [
      ["Message us", "On WhatsApp: tell us how many pouches and where to send them."],
      ["Pay", "With Satispay or Revolut, in two taps."],
      ["Receive", "Central Milan and Lugano: guaranteed delivery within 5 working days, €1.50. Rest of Italy: €3.99."],
    ],
    howCh: ["Receive", "Lugano and central Milan: guaranteed delivery within 5 working days, CHF 1.50."],
    pack: (n: string) => `Pouch of ${n} filters`,
    each: (v: string) => `${v} per filter`,
    bookText: "Our WhatsApp number is coming soon. Leave your contact: we'll message you.",
    adults: "Adults only (18+). Smoking seriously harms your health. No filter makes smoking safe.",
    privacy: "We only use your contact to reply to you. Just ask and we'll delete it.",
  },
} as const;

export async function Sito({ lang, currency }: { lang: Lang; currency: Currency }) {
  const t = T[lang];
  const settings = await getSettings(await getDb());
  const hasWhatsapp = Boolean(linkTarget("whatsapp", settings));
  const instagram = linkTarget("instagram", settings);
  const price = bagPrice(settings, currency);
  const pieces = Number(settings.pezzi) || 100;
  // Chi visita dalla Svizzera vede la consegna a Lugano in franchi.
  const how = currency === "CHF" ? [t.how[0], t.how[1], t.howCh] : t.how;

  const cta = hasWhatsapp ? (
    <a href="/vai/whatsapp?da=sito" className="s-btn s-primary s-wa">{t.wa}</a>
  ) : (
    <a href="#prenota" className="s-btn s-primary">{t.book}</a>
  );

  return (
    <div className="s">
      <header className="s-top">
        <Image src="/logo.png" alt="Tipflow" width={132} height={44} priority />
        <nav>
          {hasWhatsapp && <a href="/vai/whatsapp?da=sito">WhatsApp</a>}
          <Link href={t.other.href} className="s-lang">{t.other.label}</Link>
        </nav>
      </header>

      <section className="s-hero">
        <div className="s-hero-text">
          <p className="s-kicker">{t.kicker}</p>
          <h1>{t.title}</h1>
          <p className="s-lead">{t.lead}</p>
          <div className="s-ctas">{cta}</div>
        </div>
        <div className="s-hero-img">
          <Image src="/sito/filtro.jpg" alt="Filtro Tipflow" width={390} height={175} priority />
        </div>
      </section>

      <section id="brand" className="s-brand">
        <div className="s-brand-bg" aria-hidden="true" />
        <p className="s-kicker">{t.brandKicker}</p>
        <Image src="/logo.png" alt="Tipflow" width={480} height={158} className="s-brand-logo" />
        <h2 className="s-big">{t.brandTitle}</h2>
        <p className="s-brand-text">{t.brandText}</p>
      </section>

      <section id="consigli" className="s-section">
        <p className="s-kicker">{t.tipsKicker}</p>
        {/* Dove arrotolare: la cartina copre il tubo kraft e si ferma dove inizia il bocchino (34% del filtro). */}
        <figure className="s-roll" aria-hidden="true">
          <span className="s-roll-mark"><span>{t.rollLabel}</span></span>
          <span className="s-roll-mix" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/prova/filtro.png" alt="" width={934} height={156} className="s-roll-filter" />
          <span className="s-roll-paper" />
          <span className="s-roll-cap s-roll-cap-tip">{t.rollTip}</span>
          <span className="s-roll-cap s-roll-cap-mix">{t.rollMix}</span>
        </figure>
        <ol className="s-short">
          {t.tips.map(([title, text], i) => (
            <li key={title}><span className="s-num">{i + 1}</span><p><b>{title}</b> {text}</p></li>
          ))}
        </ol>
        <p className="s-specs-line">{t.specs}</p>
      </section>

      <section id="come" className="s-section">
        <p className="s-kicker">{t.howKicker}</p>
        <ol className="s-short">
          {how.map(([title, text], i) => (
            <li key={title}><span className="s-num">{i + 1}</span><p><b>{title}.</b> {text}</p></li>
          ))}
        </ol>
        <div className="s-price">
          <div>
            <p className="s-pack">{t.pack(String(pieces))}</p>
            <p className="s-amount">{formatPrice(price, currency, lang, false)}</p>
            <p className="s-each">{t.each(formatPrice(price / pieces, currency, lang))}</p>
          </div>
          {cta}
        </div>
      </section>

      {!hasWhatsapp && (
        <section id="prenota" className="s-section s-book-wrap">
          <div className="p-card p-book s-book">
            <PrenotaForm lang={lang} code={null}>
              <h2>{t.book}</h2>
              <p className="p-hint">{t.bookText}</p>
            </PrenotaForm>
          </div>
        </section>
      )}

      <footer className="s-foot">
        <p className="s-adults">{t.adults}</p>
        {!hasWhatsapp && <p>{t.privacy}</p>}
        <p>
          {hasWhatsapp && <><a href="/vai/whatsapp?da=sito">WhatsApp</a> · </>}
          {instagram && <><a href="/vai/instagram?da=sito">Instagram</a> · </>}
          tipflowfilters.com
        </p>
        <p className="s-copy">© {new Date().getFullYear()} Tipflow</p>
      </footer>

      <AgeGate lang={lang} />
    </div>
  );
}
