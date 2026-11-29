import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSettings, linkTarget } from "@/lib/qr";
import { bagPrice, formatPrice, type Currency } from "@/lib/valuta";
import { AgeGate } from "./AgeGate";
import { LogoShine } from "./LogoShine";
import { PrenotaForm } from "./PrenotaForm";

export type Lang = "it" | "en";

// Il sito vetrina di Tipflow in tre slide, dal disegno di fede:
// 1. il logo con un riflesso (un solo passaggio), "Better tip. Better flow.", il brand in due righe, il filtro;
// 2. come si usa;
// 3. "Provare per credere" con il pulsante WhatsApp (e "Paga con carta" se in Jarvis c'è un link Stripe).
// Finché in Jarvis (Test QR) non c'è il numero WhatsApp, il pulsante dice "in arrivo" e sotto c'è "Avvisami".
const T = {
  it: {
    other: { href: "/en", label: "EN" },
    tagline: "Better tip. Better flow.",
    brandTitle: "Partiamo da uno.",
    brandText: "Un solo prodotto, per iniziare. Il migliore sul mercato: carbone attivo di cocco, bocchino integrato, il nostro tag su ogni filtro.",
    stay: "Stay tuned…",
    filterAlt: "Il filtro Tipflow che gira",
    specs: "6 × 39 mm · carbone attivo di cocco",
    howKicker: "Come si usa",
    howTitle: "Semplice.\nCome deve essere.",
    rollLabel: "Chiudi qui",
    rollTip: "Bocchino",
    rollMix: "Miscela",
    how: [
      ["Chiudi all'altezza del bocchino.", "La cartina termina all'altezza del bocchino."],
      ["Monouso.", "Non riutilizzare."],
    ],
    best: "Preferibilmente per",
    tryTitle: "Provare\nper credere.",
    pack: (n: string) => `Busta da ${n} filtri`,
    wa: "Ordina su WhatsApp",
    waSoon: "WhatsApp in arrivo",
    card: "Paga con carta",
    pay: "Paghi con Satispay o Revolut.",
    ship: "Consegna Milano centro e Lugano 1,50 €, resto d'Italia 3,99 €.",
    shipCh: "Consegna a Lugano e Milano centro CHF 1.50.",
    soonText: "Il numero WhatsApp arriva a breve. Lasciaci il tuo e ti scriviamo noi.",
    adults: "Solo maggiorenni (18+). Fumare nuoce gravemente alla salute. Nessun filtro rende sicuro il fumo.",
    privacy: "Usiamo il tuo contatto solo per risponderti. Per farlo cancellare basta chiedercelo.",
    next: "Scorri",
  },
  en: {
    other: { href: "/", label: "IT" },
    tagline: "Better tip. Better flow.",
    brandTitle: "We start with one.",
    brandText: "One product, to begin with. The best on the market: coconut activated carbon, built-in tip, our tag on every filter.",
    stay: "Stay tuned…",
    filterAlt: "The Tipflow filter spinning",
    specs: "6 × 39 mm · coconut activated carbon",
    howKicker: "How to use",
    howTitle: "Simple.\nAs it should be.",
    rollLabel: "Close here",
    rollTip: "Tip",
    rollMix: "Blend",
    how: [
      ["Close it where the tip begins.", "The paper ends where the tip begins."],
      ["Single use.", "Do not reuse."],
    ],
    best: "Best with",
    tryTitle: "Try it\nto believe it.",
    pack: (n: string) => `Pouch of ${n} filters`,
    wa: "Order on WhatsApp",
    waSoon: "WhatsApp coming soon",
    card: "Pay by card",
    pay: "Pay with Satispay or Revolut.",
    ship: "Delivery to central Milan and Lugano €1.50, rest of Italy €3.99.",
    shipCh: "Delivery to Lugano and central Milan CHF 1.50.",
    soonText: "Our WhatsApp number is coming soon. Leave yours and we'll message you.",
    adults: "Adults only (18+). Smoking seriously harms your health. No filter makes smoking safe.",
    privacy: "We only use your contact to reply to you. Just ask and we'll delete it.",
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

export async function Sito({ lang, currency }: { lang: Lang; currency: Currency }) {
  const t = T[lang];
  const settings = await getSettings(await getDb());
  const hasWhatsapp = Boolean(linkTarget("whatsapp", settings));
  const instagram = linkTarget("instagram", settings);
  const stripe = /^https:\/\//i.test(settings.stripe.trim()) ? settings.stripe.trim() : null;
  const price = bagPrice(settings, currency);
  const pieces = Number(settings.pezzi) || 100;
  const ship = currency === "CHF" ? t.shipCh : t.ship;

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
          <span className="s-roll-cap s-roll-cap-mix">{t.rollMix}</span>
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
        <h2 className="sx-try-title">{t.tryTitle}</h2>
        <p className="sx-offer">
          {t.pack(String(pieces))} · <b>{formatPrice(price, currency, lang, false)}</b>
        </p>
        <div className="sx-ctas">
          {hasWhatsapp ? (
            <a href="/vai/whatsapp?da=sito" className="sx-btn sx-wa">{t.wa}</a>
          ) : (
            <a href="#avvisami" className="sx-btn sx-soon">{t.waSoon}</a>
          )}
          {stripe && <a href={stripe} className="sx-btn sx-card" rel="noopener">{t.card}</a>}
        </div>
        <p className="sx-small">{stripe ? ship : `${t.pay} ${ship}`}</p>

        {!hasWhatsapp && (
          <div id="avvisami" className="p-card p-book sx-book">
            <PrenotaForm lang={lang} code={null} compact>
              <p className="p-hint">{t.soonText}</p>
            </PrenotaForm>
          </div>
        )}

        <footer className="sx-foot">
          <p className="sx-adults">{t.adults}</p>
          {!hasWhatsapp && <p>{t.privacy}</p>}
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
