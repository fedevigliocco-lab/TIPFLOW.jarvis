import { Anton } from "next/font/google";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSettings, linkTarget } from "@/lib/qr";
import type { Currency } from "@/lib/valuta";
import { AgeGate } from "./AgeGate";
import { LogoShine } from "./LogoShine";

export type Lang = "it" | "en";

// Il font dei titoli (scelta di fede: "Street premium"), esposto come variabile CSS --font-titoli.
const titoli = Anton({ subsets: ["latin"], weight: "400", variable: "--font-titoli" });

// Il sito vetrina di Tipflow in tre slide, dal disegno di fede:
// 1. il logo con un riflesso (un solo passaggio), la descrizione e in fondo "Better tip. Better flow.";
// 2. come si usa (monouso, chiudi qui) e "Non ti fidi?" che porta alla 3;
// 3. "Provare per credere" con il pulsante WhatsApp (e "Paga con carta" se in Jarvis c'è un link Stripe).
// Finché in Jarvis (Test QR) non c'è il numero WhatsApp, il pulsante dice "in arrivo" e sotto c'è "Avvisami".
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
    rollTip: "Bocchino",
    how: ["Monouso.", "Chiudi la cartina qui e goditela."],
    doubt: "Non ti fidi?",
    tryTitle: ["Provare", "per", "credere."],
    packAlt: "La busta Tipflow da 100 filtri",
    wa: "Ordina su WhatsApp",
    waSoon: "WhatsApp in arrivo",
    card: "Paga con carta",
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
    rollTip: "Tip",
    how: ["Single use.", "Close the paper here and enjoy it."],
    doubt: "Not convinced?",
    tryTitle: ["Try it", "to", "believe it."],
    packAlt: "The Tipflow pouch of 100 filters",
    wa: "Order on WhatsApp",
    waSoon: "WhatsApp coming soon",
    card: "Pay by card",
    adults: "Adults only (18+). Smoking seriously harms your health. No filter makes smoking safe.",
    next: "Scroll",
  },
} as const;

export async function Sito({ lang }: { lang: Lang; currency: Currency }) {
  const t = T[lang];
  const settings = await getSettings(await getDb());
  const hasWhatsapp = Boolean(linkTarget("whatsapp", settings));
  const instagram = linkTarget("instagram", settings);
  const stripe = /^https:\/\//i.test(settings.stripe.trim()) ? settings.stripe.trim() : null;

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
          <span className="sx-fig-cap">{t.rollTip}</span>
        </figure>
        <p className="sx-use-text">
          <b>{t.how[0]}</b>
          <span>{t.how[1]}</span>
        </p>
        <a href="#prova" className="sx-doubt">{t.doubt} <span aria-hidden="true">↓</span></a>
      </section>

      {/* 3 · Provare per credere */}
      <section id="prova" className="sx-slide sx-try">
        <h2 className="sx-try-title">
          <span>{t.tryTitle[0]}</span>
          <em>{t.tryTitle[1]}</em>
          <span>{t.tryTitle[2]}</span>
        </h2>
        <figure className="sx-pack">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sito/bustina-3d.webp" alt={t.packAlt} width={1128} height={1689} />
        </figure>
        <div className="sx-ctas">
          {hasWhatsapp ? (
            <a href="/vai/whatsapp?da=sito" className="sx-btn sx-wa">{t.wa}</a>
          ) : (
            <span className="sx-btn sx-soon">{t.waSoon}</span>
          )}
          {stripe && <a href={stripe} className="sx-btn sx-card" rel="noopener">{t.card}</a>}
        </div>

        <footer className="sx-foot">
          <p className="sx-adults">{t.adults}</p>
          <p>
            {hasWhatsapp && <><a href="/vai/whatsapp?da=sito">WhatsApp</a> · </>}
            {instagram && <><a href="/vai/instagram?da=sito">Instagram</a> · </>}
            © {new Date().getFullYear()} Tipflow
          </p>
        </footer>
      </section>

      <AgeGate lang={lang} />
    </div>
  );
}
