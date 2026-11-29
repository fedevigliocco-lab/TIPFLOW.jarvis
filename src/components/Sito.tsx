import { Bodoni_Moda } from "next/font/google";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSettings, linkTarget } from "@/lib/qr";
import type { Currency } from "@/lib/valuta";
import { AgeGate } from "./AgeGate";
import { LogoShine } from "./LogoShine";

export type Lang = "it" | "en";

// Il font "premium" della scritta Provare per credere.
const serif = Bodoni_Moda({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"] });

// Il sito vetrina di Tipflow in tre slide, dal disegno di fede:
// 1. il logo con un riflesso (un solo passaggio), "Better tip. Better flow.", il brand in due righe, il filtro;
// 2. come si usa;
// 3. "Provare per credere" con il pulsante WhatsApp (e "Paga con carta" se in Jarvis c'è un link Stripe).
// Finché in Jarvis (Test QR) non c'è il numero WhatsApp, il pulsante dice "in arrivo" e sotto c'è "Avvisami".
const T = {
  it: {
    other: { href: "/en", label: "EN" },
    tagline: "Better tip. Better flow.",
    brandTitle: "Filtro a carbone attivo con bocchino integrato.",
    brandText: "Il carbone trattiene, il bocchino allunga il percorso del fumo: arriva più fresco e più pulito. Monouso, preciso, sempre nuovo. Un solo prodotto, fatto per essere il migliore.",
    stay: "Stay tuned…",
    filterAlt: "Il filtro Tipflow che gira",
    specs: "6 × 39 mm · carbone attivo di cocco",
    howKicker: "Come si usa",
    howTitle: "Semplice.\nCome deve essere.",
    rollLabel: "Chiudi qui",
    rollTip: "Bocchino",
    how: [
      ["Chiudi all'altezza del bocchino.", "La cartina termina all'altezza del bocchino."],
      ["Monouso.", "Non riutilizzare."],
    ],
    best: "Preferibilmente per",
    tryTitle: ["Provare", "per", "credere."],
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
    brandText: "The carbon holds back, the tip lengthens the smoke's path: it reaches you cooler and cleaner. Single use, precise, always fresh. One product, made to be the best.",
    stay: "Stay tuned…",
    filterAlt: "The Tipflow filter spinning",
    specs: "6 × 39 mm · coconut activated carbon",
    howKicker: "How to use",
    howTitle: "Simple.\nAs it should be.",
    rollLabel: "Close here",
    rollTip: "Tip",
    how: [
      ["Close it where the tip begins.", "The paper ends where the tip begins."],
      ["Single use.", "Do not reuse."],
    ],
    best: "Best with",
    tryTitle: ["Try it", "to", "believe it."],
    wa: "Order on WhatsApp",
    waSoon: "WhatsApp coming soon",
    card: "Pay by card",
    adults: "Adults only (18+). Smoking seriously harms your health. No filter makes smoking safe.",
    next: "Scroll",
  },
} as const;

// L'icona del cioccolato per il terzo punto di "Come si usa" (scelta di fede, al posto della parola).
function Choco() {
  return (
    <svg className="sx-choco" viewBox="0 0 64 44" width="44" height="30" aria-hidden="true">
      <path d="M6 4h52a2 2 0 0 1 2 2v26l-10 8H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#5a3522" />
      <path d="M60 32l-10 8v-6a2 2 0 0 1 2-2z" fill="#3e2418" />
      {[0, 1, 2].map((c) =>
        [0, 1].map((r) =>
          c === 2 && r === 1 ? null : (
            <rect key={`${c}${r}`} x={9 + c * 17} y={8 + r * 16} width="14" height="12" rx="2" fill="#7a4a30" stroke="#94603f" strokeWidth="1" />
          ),
        ),
      )}
    </svg>
  );
}

export async function Sito({ lang }: { lang: Lang; currency: Currency }) {
  const t = T[lang];
  const settings = await getSettings(await getDb());
  const hasWhatsapp = Boolean(linkTarget("whatsapp", settings));
  const instagram = linkTarget("instagram", settings);
  const stripe = /^https:\/\//i.test(settings.stripe.trim()) ? settings.stripe.trim() : null;

  return (
    <div className="sx">
      <header className="sx-top">
        <Link href={t.other.href} className="sx-lang">{t.other.label}</Link>
      </header>

      {/* 1 · Apertura */}
      <section className="sx-slide sx-open">
        <div className="sx-a">
          <LogoShine />
          <p className="sx-tagline">{t.tagline}</p>
        </div>
        <div className="sx-x">
          <h2>{t.brandTitle}</h2>
          <p>{t.brandText}</p>
          <p className="sx-stay">{t.stay}</p>
        </div>
        <figure className="sx-y">
          {/* Il filtro fa un solo giro e poi resta fermo. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/prova/filtro-gira.webp" alt={t.filterAlt} width={880} height={147} />
          <figcaption>{t.specs}</figcaption>
        </figure>
        <a href="#come" className="sx-next" aria-label={t.next}>↓</a>
      </section>

      {/* 2 · Come si usa */}
      <section id="come" className="sx-slide">
        <p className="sx-kicker">{t.howKicker}</p>
        <h2>{t.howTitle}</h2>
        {/* Dove chiudere: la cartina copre il tubo kraft e si ferma dove inizia il bocchino. */}
        <figure className="s-roll" aria-hidden="true">
          <span className="s-roll-mark"><span>{t.rollLabel}</span></span>
          <span className="s-roll-mix" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/prova/filtro.png" alt="" width={934} height={156} className="s-roll-filter" />
          <span className="s-roll-paper" />
          <span className="s-roll-cap s-roll-cap-tip">{t.rollTip}</span>
        </figure>
        <ol className="sx-how">
          {t.how.map(([title, text], i) => (
            <li key={title}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <p><b>{title}</b> {text}</p>
            </li>
          ))}
          <li>
            <span>03</span>
            <p><b className="sx-best">{t.best} <Choco /></b></p>
          </li>
        </ol>
        <a href="#prova" className="sx-next" aria-label={t.next}>↓</a>
      </section>

      {/* 3 · Provare per credere */}
      <section id="prova" className="sx-slide sx-try">
        <h2 className={`sx-try-title ${serif.className}`}>
          <span>{t.tryTitle[0]}</span>
          <em>{t.tryTitle[1]}</em>
          <span>{t.tryTitle[2]}</span>
        </h2>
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
