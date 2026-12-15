import { Anton } from "next/font/google";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSettings, linkTarget, stripeLink } from "@/lib/qr";
import { bagPrice, formatPrice, type Currency } from "@/lib/valuta";
import { AgeGate } from "./AgeGate";
import { Bustina4D } from "./Bustina4D";
import { LogoShine } from "./LogoShine";
import { SitoChat } from "./SitoChat";

export type Lang = "it" | "en";

// Costo di consegna fisso, uguale in euro e in franchi.
const SHIPPING = 2.99;

// Il font dei titoli (scelta di fede: "Street premium"), esposto come variabile CSS --font-titoli.
const titoli = Anton({ subsets: ["latin"], weight: "400", variable: "--font-titoli" });

// Il sito vetrina di Tipflow in tre slide, dal disegno di fede:
// 1. il logo con un riflesso (un solo passaggio), la descrizione e in fondo "Better tip. Better flow.";
// 2. come si usa (chiudi all'inizio del bocchino, monouso) e "Interessato?" che porta alla 3;
// 3. La frase finale (tryTitle) con "Scrivici" (apre la chat del sito) e sopra "Acquista" se in Jarvis c'è il link Stripe (in franchi per la Svizzera).
// La chat del sito (SitoChat) ha preso il posto di WhatsApp: Meta non permette l'API WhatsApp per accessori da fumo.
const T = {
  it: {
    other: { href: "/en", label: "EN" },
    tagline: "Better tip. Better flow.",
    brandTitle: "Filtro a carbone attivo con bocchino integrato.",
    brandText: [
      "Il carbone trattiene, il bocchino allunga il percorso del fumo: arriva più fresco e più pulito.",
      "Monouso, preciso e comodo.",
      "Un solo prodotto, fatto per essere il migliore.",
    ],
    howTitle: "Come si usa",
    rollLabel: "Chiudi qui",
    how: ["Chiudi la cartina all'inizio del bocchino ergonomico", "Monouso"],
    doubt: "Interessato?",
    // Frase della slide 3: una o più righe grandi in Anton.
    tryTitle: ["Provalo.", "Capirai."],
    packAlt: "La busta Tipflow da 100 filtri",
    chat: "Scrivici",
    chatNote: "Rispondiamo subito, 24 ore su 24.",
    buy: "Acquista",
    buyNote: (consegna: string) => `Pagamento sicuro con carta, Apple Pay o Google Pay. Consegna ${consegna}, in 3-10 giorni lavorativi.`,
    adults: "Solo maggiorenni (18+). Fumare nuoce gravemente alla salute. Nessun filtro rende sicuro il fumo.",
    next: "Scorri",
  },
  en: {
    other: { href: "/", label: "IT" },
    tagline: "Better tip. Better flow.",
    brandTitle: "Activated carbon filter with a built-in tip.",
    brandText: [
      "The carbon holds back, the tip lengthens the smoke's path: it reaches you cooler and cleaner.",
      "Single use, precise and handy.",
      "One product, made to be the best.",
    ],
    howTitle: "How to use",
    rollLabel: "Close here",
    how: ["Close the paper where the ergonomic tip begins", "Single use"],
    doubt: "Interested?",
    tryTitle: ["Try it.", "You'll see."],
    packAlt: "The Tipflow pouch of 100 filters",
    chat: "Message us",
    chatNote: "We reply right away, 24/7.",
    buy: "Buy now",
    buyNote: (consegna: string) => `Secure payment by card, Apple Pay or Google Pay. Delivery ${consegna}, in 3-10 working days.`,
    adults: "Adults only (18+). Smoking seriously harms your health. No filter makes smoking safe.",
    next: "Scroll",
  },
} as const;

export async function Sito({ lang, currency }: { lang: Lang; currency: Currency }) {
  const t = T[lang];
  const settings = await getSettings(await getDb());
  const instagram = linkTarget("instagram", settings);
  const buy = stripeLink(settings, currency, lang);
  const pezzi = Number(settings.pezzi) || 100;
  const price = buy ? formatPrice(bagPrice(settings, buy.currency), buy.currency, lang, false) : "";
  // Consegna fissa (decisione di fede, 15 dic 2026): 2,99 nella valuta del link, da impostare uguale nel Payment Link di Stripe.
  const consegna = buy ? formatPrice(SHIPPING, buy.currency, lang) : "";

  return (
    <div className={`sx ${titoli.variable}`}>
      <header className="sx-top">
        <Link href={t.other.href} className="sx-lang">{t.other.label}</Link>
      </header>

      {/* 1 · Apertura */}
      <section className="sx-slide sx-open">
        <div className="sx-a">
          <LogoShine />
        </div>
        <div className="sx-x">
          <h2>{t.brandTitle}</h2>
          {t.brandText.map((line) => <p key={line}>{line}</p>)}
          <p className="sx-tagline">{t.tagline}</p>
        </div>
        <a href="#come" className="sx-next" aria-label={t.next}>↓</a>
      </section>

      {/* 2 · Come si usa */}
      <section id="come" className="sx-slide sx-use">
        <h2>{t.howTitle}</h2>
        {/* Dove chiudere: la cartina si ferma dove finisce il bocchino e inizia il tubo kraft (34% del filtro). */}
        <figure className="sx-fig" aria-hidden="true">
          <span className="sx-fig-mark"><span>{t.rollLabel}</span></span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sito/filtro-pulito.webp" alt="" width={880} height={147} />
        </figure>
        <ul className="sx-use-list">
          <li>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3v18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 3" /><path d="M5 9h5v6H5zM14 8h6v8h-6z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
            <span>{t.how[0]}</span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            <span>{t.how[1]}</span>
          </li>
        </ul>
        <a href="#prova" className="sx-doubt">{t.doubt} <span aria-hidden="true">↓</span></a>
      </section>

      {/* 3 · Frase finale, bustina e WhatsApp */}
      <section id="prova" className="sx-slide sx-try">
        <h2 className="sx-try-title">
          {t.tryTitle.map((riga) => <span key={riga}>{riga}</span>)}
        </h2>
        <Bustina4D alt={t.packAlt} />
        <div className="sx-ctas">
          {buy && (
            <a href={buy.href} className="sx-btn sx-buy" rel="noopener">
              {t.buy} <span>· {pezzi} pz · {price}</span>
            </a>
          )}
          <button type="button" data-chat className="sx-btn sx-chat">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            {t.chat}
          </button>
        </div>
        <p className="sx-buy-note">{buy ? `${t.buyNote(consegna)} ` : ""}{t.chatNote}</p>

        <footer className="sx-foot">
          <p className="sx-adults">{t.adults}</p>
          <p>
            {instagram && <><a href="/vai/instagram?da=sito">Instagram</a> · </>}
            © {new Date().getFullYear()} Tipflow
          </p>
        </footer>
      </section>

      <AgeGate lang={lang} />
      <SitoChat lang={lang} />
    </div>
  );
}
