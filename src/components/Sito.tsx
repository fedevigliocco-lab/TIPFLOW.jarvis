import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSettings, linkTarget } from "@/lib/qr";
import { bagPrice, formatPrice, type Currency } from "@/lib/valuta";
import { AgeGate } from "./AgeGate";
import { PrenotaForm } from "./PrenotaForm";
import { WaBar } from "./WaBar";

export type Lang = "it" | "en";

// Il sito vetrina di Tipflow: una pagina sola, corta, che porta a scriverci su WhatsApp.
// Ordine: apertura con prezzo e pulsante, come si usa (un disegno e una riga), come ordini (3 passi), pulsante.
// Finché in Jarvis (Test QR) non c'è il numero WhatsApp, il pulsante dice "in arrivo" e sotto c'è "Avvisami".
const T = {
  it: {
    other: { href: "/en", label: "EN" },
    kicker: "Filtri a carbone attivo · Milano",
    title: "Better tip.\nBetter flow.",
    lead: "Carbone attivo di cocco e bocchino integrato. Un tiro più pulito e fresco, in ogni rollata.",
    wa: "Ordina su WhatsApp",
    waSoon: "WhatsApp in arrivo",
    pack: (n: string) => `Busta da ${n} filtri`,
    each: (v: string) => `${v} a filtro`,
    tipsKicker: "Come si usa",
    rollLabel: "Arrotola fin qui",
    rollTip: "Bocchino",
    rollMix: "Miscela",
    tips: "Arrotola fino all'inizio del bocchino, con una miscela fine e compatta. Uno per rollata.",
    specs: "6 mm × 39 mm · carbone attivo di cocco · monouso",
    howKicker: "Come ordini",
    how: [
      ["Scrivici", "su WhatsApp quante buste e dove."],
      ["Paghi", "con Satispay o Revolut."],
      ["Ricevi", "entro 5 giorni lavorativi."],
    ],
    ship: "Consegna Milano centro e Lugano 1,50 €, resto d'Italia 3,99 €.",
    shipCh: "Consegna a Lugano e Milano centro CHF 1.50.",
    soonText: "Il numero WhatsApp arriva a breve. Lasciaci il tuo e ti scriviamo noi.",
    adults: "Solo maggiorenni (18+). Fumare nuoce gravemente alla salute. Nessun filtro rende sicuro il fumo.",
    privacy: "Usiamo il tuo contatto solo per risponderti. Per farlo cancellare basta chiedercelo.",
  },
  en: {
    other: { href: "/", label: "IT" },
    kicker: "Activated carbon filters · Milan",
    title: "Better tip.\nBetter flow.",
    lead: "Coconut activated carbon and a built-in tip. A cleaner, cooler draw in every roll.",
    wa: "Order on WhatsApp",
    waSoon: "WhatsApp coming soon",
    pack: (n: string) => `Pouch of ${n} filters`,
    each: (v: string) => `${v} per filter`,
    tipsKicker: "How to use",
    rollLabel: "Roll up to here",
    rollTip: "Tip",
    rollMix: "Blend",
    tips: "Roll up to where the tip begins, with a fine, compact blend. One per roll.",
    specs: "6 mm × 39 mm · coconut activated carbon · single use",
    howKicker: "How to order",
    how: [
      ["Message us", "on WhatsApp: how many pouches and where."],
      ["Pay", "with Satispay or Revolut."],
      ["Receive", "within 5 working days."],
    ],
    ship: "Delivery to central Milan and Lugano €1.50, rest of Italy €3.99.",
    shipCh: "Delivery to Lugano and central Milan CHF 1.50.",
    soonText: "Our WhatsApp number is coming soon. Leave yours and we'll message you.",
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
  const ship = currency === "CHF" ? t.shipCh : t.ship;

  const cta = hasWhatsapp ? (
    <a href="/vai/whatsapp?da=sito" className="s-btn s-primary s-wa s-cta">{t.wa}</a>
  ) : (
    <a href="#avvisami" className="s-btn s-cta s-soon">{t.waSoon}</a>
  );

  return (
    <div className="s">
      <header className="s-top">
        <Image src="/logo.png" alt="Tipflow" width={132} height={44} priority />
        <nav>
          <Link href={t.other.href} className="s-lang">{t.other.label}</Link>
        </nav>
      </header>

      <section className="s-hero">
        <div className="s-hero-img">
          <Image src="/sito/filtro.jpg" alt="Filtro Tipflow" width={390} height={175} priority />
        </div>
        <div className="s-hero-text">
          <p className="s-kicker">{t.kicker}</p>
          <h1>{t.title}</h1>
          <p className="s-lead">{t.lead}</p>
          <p className="s-offer">
            <span>{t.pack(String(pieces))}</span>
            <b>{formatPrice(price, currency, lang, false)}</b>
            <span className="s-each">{t.each(formatPrice(price / pieces, currency, lang))}</span>
          </p>
          {cta}
        </div>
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
        <p className="s-tips">{t.tips}</p>
        <p className="s-specs-line">{t.specs}</p>
      </section>

      <section id="come" className="s-section">
        <p className="s-kicker">{t.howKicker}</p>
        <ol className="s-short">
          {t.how.map(([title, text], i) => (
            <li key={title}><span className="s-num">{i + 1}</span><p><b>{title}</b> {text}</p></li>
          ))}
        </ol>
        <p className="s-ship">{ship}</p>
        {cta}
      </section>

      {!hasWhatsapp && (
        <section id="avvisami" className="s-section s-book-wrap">
          <div className="p-card p-book s-book">
            <PrenotaForm lang={lang} code={null} compact>
              <p className="p-hint">{t.soonText}</p>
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

      {hasWhatsapp && (
        <WaBar label={`${t.wa} · ${formatPrice(price, currency, lang, false)}`} />
      )}

      <AgeGate lang={lang} />
    </div>
  );
}
