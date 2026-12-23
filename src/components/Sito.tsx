import Link from "next/link";
import { getDb } from "@/lib/db";
import { FONT_KEYS, FONT_VARIABLES, fontStyle, type FontRole } from "@/lib/fonts";
import { emailHref, getSettings, linkTarget, stripeLink } from "@/lib/qr";
import Acquista from "./Acquista";
import { bagPrice, formatPrice, type Zone } from "@/lib/valuta";
import { AgeGate } from "./AgeGate";
import { Bustina3D } from "./Bustina3D";
import { Filtro } from "./Filtro";
import { LogoShine } from "./LogoShine";
import { SitoChat } from "./SitoChat";
import { ContaVisita } from "./ContaVisita";
import { RecensioneForm } from "./RecensioneForm";
import { publicReviews, type PublicReview } from "@/lib/recensioni";

export type Lang = "it" | "en";
// WhatsApp NON sul sito (23 dic, fede): sta nella pagina del QR insieme a sito e Instagram.
// Franco lo dà in chat solo a rivenditori, ordini da 20 buste ed emergenze.
const MOSTRA_WHATSAPP = false;
// L'email di contatto scelta da fede (16 dic): si può cambiare in Jarvis > Impostazioni.
const EMAIL_PREDEFINITA = "tipflow.infocollab@gmail.com";
// Le voci del menu in alto (scelta di fede, 15 dic 2026): Home = le tre slide, Parla con noi = chat, WhatsApp, email.
export type Pagina = "home" | "acquista" | "parla" | "recensione";
// Le voci del menu: la pagina Recensione non è nel menu, ci si arriva dal link sotto Acquista.
const MENU = ["home", "acquista", "parla"] as const;

// Gli indirizzi di ogni pagina nelle due lingue: il pulsante IT/EN resta sulla stessa pagina.
const PATH: Record<Pagina, Record<Lang, string>> = {
  // Il sito si apre sulla pagina Acquista (19 dic 2026, fede): la Home ha il suo indirizzo.
  home: { it: "/home", en: "/en/home" },
  acquista: { it: "/", en: "/en" },
  parla: { it: "/parla-con-noi", en: "/en/contact" },
  recensione: { it: "/recensione", en: "/en/review" },
};


// I font (titoli, etichette, testo) si scelgono in Jarvis > Impostazioni > Font del sito: vedi lib/fonts.ts.

// Il sito vetrina di Tipflow. Menu in alto: Home (le tre slide) e Parla con noi (chat 24/7, WhatsApp, email).
// Home, dal disegno di fede:
// 1. il logo con un riflesso (un solo passaggio), la descrizione e in fondo "Better tip. Better flow.";
// 2. come si usa (chiudi all'inizio del bocchino, monouso) e "Interessato?" che porta alla 3;
// 3. struttura del filtro; 4. perché il carbone attivo e "Provalo" verso la pagina Acquista (3 e 4 scambiate il 19 dic, fede).
// Il sito si apre sulla pagina Acquista: frase, bustina 3D, prezzo, Acquista, "Scrivici" (apre la chat del sito).
// La chat del sito (SitoChat) ha preso il posto di WhatsApp: Meta non permette l'API WhatsApp per accessori da fumo.
const T = {
  it: {
    otherLabel: "EN",
    menu: { home: "Home", acquista: "Acquista", parla: "Parla con noi" },
    // Slide 3 della Home (16 dic, fede): la struttura del filtro, come sul retro della bustina.
    structTitle: "Struttura del filtro",
    struct: [
      ["Bocchino ergonomico", "Presa comoda e sicura"],
      ["Tappo in fibra", "Trattiene i granuli di carbone"],
      ["Carbone attivo di cocco", "Filtra e rinfresca ogni tiro"],
      ["Tappo in ceramica", "Flusso d'aria regolare"],
    ],
    structAlt: "Sezione del filtro Tipflow: bocchino, tappo in fibra, carbone attivo, tappo in ceramica",
    toShop: "Provalo",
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
    // Testo approvato da fede (15 dic 2026): niente promesse sulla salute.
    whyTitle: "Perché il carbone attivo",
    why: [
      "Immagina un labirinto minuscolo, fatto di milioni di corridoi invisibili a occhio nudo. Il carbone attivo è proprio questo.",
      "Si ottiene scaldando il carbone ad altissima temperatura con il vapore, che lo riempie di milioni di micro-cavità. Se potessi aprire e stendere tutte le pareti di queste cavità, un solo grammo coprirebbe circa 1.000 m², quanto quattro campi da tennis.",
      "Quando aspiri, il fumo attraversa il filtro. Le sostanze che lo rendono aspro, pesante e dall'odore forte restano attaccate alle pareti, come la polvere su un panno. Non c'è nessuna reazione chimica, è una semplice attrazione fisica, che si chiama adsorbimento.",
      "A te arriva il resto: un fumo più leggero, più morbido e più pulito.",
    ],
    whyEnd: "È lo stesso principio delle caraffe filtranti per l'acqua e delle cappe da cucina.",
    doubt: "Interessato?",
    // Frase della slide 3: una o più righe grandi in Anton.
    tryTitle: ["Il dettaglio", "che cambia tutto."],
    trySub: "Provalo e facci sapere.",
    product: "Tipflow · 100 filtri",
    packAlt: "La busta Tipflow da 100 filtri",
    chat: "Scrivici",
    question: "Hai una domanda?",
    buy: "Acquista",
    delivery: (consegna: string) => `Consegna ${consegna} · 3-10 giorni lavorativi`,
    deliveryFree: "Consegna gratuita · 3-10 giorni lavorativi",
    one: "1 pacco",
    more: "2+ pacchi",
    freeShip: "Consegna gratis",
    freeBanner: "Consegna gratis da 2 pacchi",
    secure: "Pagamento sicuro con Stripe",
    spin: "Trascina per girarla",
    adults: "Solo maggiorenni (18+). Fumare nuoce gravemente alla salute. Nessun filtro rende sicuro il fumo.",
    next: "Scorri",
    talkTitle: "Parla con noi",
    // Frase sopra i pulsanti (fede, 20 dic 2026).
    talkLead: "Domande sul prodotto, un ordine o un consiglio? Scrivici: il nostro customer care risponde 24 ore su 24.",
    talk: {
      chat: { title: "Chat 24/7", note: "Rispondiamo subito, qui sul sito." },
      whatsapp: { title: "WhatsApp rivenditori", note: "Tabacchi, smoke shop e negozi." },
      email: { title: "Email", note: "Per ordini grandi, negozi e collaborazioni." },
    },
    soon: "In arrivo",
    // Recensioni (23 dic 2026, fede): il link per lasciarla è visibile, le recensioni si vedono solo se fede le approva.
    reviewLink: "Lascia una recensione",
    reviewTitle: "Recensioni",
    reviewLead: "Hai provato TIPFLOW? Raccontaci com'è andata.",
    reviewsTitle: "Chi l'ha provato",
    verified: { campione: "Ha provato il campione", acquisto: "Acquisto verificato", nessuna: "" },
  },
  en: {
    otherLabel: "IT",
    menu: { home: "Home", acquista: "Buy", parla: "Talk to us" },
    structTitle: "Filter structure",
    struct: [
      ["Ergonomic tip", "Comfortable, secure grip"],
      ["Fiber cap", "Keeps the granules in"],
      ["Coconut activated carbon", "Filters and cools every draw"],
      ["Ceramic end cap", "Even airflow"],
    ],
    structAlt: "Cross-section of the Tipflow filter: tip, fiber cap, activated carbon, ceramic end cap",
    toShop: "Try it",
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
    whyTitle: "Why activated carbon",
    why: [
      "Picture a tiny maze, made of millions of corridors invisible to the naked eye. That is exactly what activated carbon is.",
      "It is made by heating carbon to a very high temperature with steam, which fills it with millions of micro-cavities. If you could open up and lay flat all the walls of these cavities, a single gram would cover about 1,000 m², as much as four tennis courts.",
      "When you draw, the smoke passes through the filter. The substances that make it harsh, heavy and strong-smelling stick to the walls, like dust on a cloth. There is no chemical reaction, just a simple physical attraction called adsorption.",
      "What reaches you is the rest: lighter, smoother, cleaner smoke.",
    ],
    whyEnd: "It's the same principle behind water filter jugs and kitchen hoods.",
    doubt: "Interested?",
    tryTitle: ["The detail", "that changes everything."],
    trySub: "Try it and let us know.",
    product: "Tipflow · 100 filters",
    packAlt: "The Tipflow pouch of 100 filters",
    chat: "Message us",
    question: "Got a question?",
    buy: "Buy now",
    delivery: (consegna: string) => `Delivery ${consegna} · 3-10 working days`,
    deliveryFree: "Free delivery · 3-10 working days",
    one: "1 pack",
    more: "2+ packs",
    freeShip: "Free delivery",
    freeBanner: "Free delivery on 2+ packs",
    secure: "Secure payment with Stripe",
    spin: "Drag to turn it",
    adults: "Adults only (18+). Smoking seriously harms your health. No filter makes smoking safe.",
    next: "Scroll",
    talkTitle: "Talk to us",
    talkLead: "Questions about the product, an order or some advice? Message us: our customer care replies 24/7.",
    talk: {
      chat: { title: "Chat 24/7", note: "We reply right away, here on the site." },
      whatsapp: { title: "WhatsApp for retailers", note: "Tobacconists, smoke shops and stores." },
      email: { title: "Email", note: "For large orders, shops and partnerships." },
    },
    soon: "Coming soon",
    reviewLink: "Leave a review",
    reviewTitle: "Reviews",
    reviewLead: "Tried TIPFLOW? Tell us how it went.",
    reviewsTitle: "From people who tried it",
    verified: { campione: "Tried a sample", acquisto: "Verified purchase", nessuna: "" },
  },
} as const;

export async function Sito({
  lang,
  zone,
  pagina = "home",
  fonti,
}: {
  lang: Lang;
  zone: Zone;
  pagina?: Pagina;
  // Anteprima dal vivo da Jarvis: font da provare senza salvarli.
  fonti?: Partial<Record<FontRole, string>>;
}) {
  const t = T[lang];
  const settings = await getSettings(await getDb());
  const font = (role: FontRole) => fonti?.[role] ?? settings[FONT_KEYS[role]];
  const fontVars = fontStyle({ titoli: font("titoli"), etichette: font("etichette"), testo: font("testo") });
  const instagram = linkTarget("instagram", settings);
  const whatsapp = linkTarget("whatsapp", settings, lang);
  const email = emailHref(settings.email || EMAIL_PREDEFINITA);
  const buy = stripeLink(settings, zone, lang);
  // Da 2 pacchi consegna gratis: compare solo se c'è anche il link "normale" della zona.
  const buyMore = buy ? stripeLink(settings, zone, lang, true) : null;
  const pezzi = Number(settings.pezzi) || 100;
  const currency = buy?.currency ?? (zone === "CH" ? "CHF" : "EUR");
  const price = formatPrice(bagPrice(settings, currency), currency, lang, false);
  // La tariffa di consegna della zona, uguale a quella del Payment Link.
  const consegna = buy ? formatPrice(buy.shipping, buy.currency, lang) : "";
  // Le recensioni approvate compaiono solo se fede accende "Mostra sul sito" in Jarvis > Test mercato.
  const reviews = pagina === "acquista" && settings.recensioni_sito === "1" ? await publicReviews(await getDb()) : [];

  return (
    <div className={`sx ${FONT_VARIABLES}`} style={fontVars as React.CSSProperties}>
      <header className="sx-top">
        <span aria-hidden="true" />
        <nav className="sx-menu" aria-label="Menu">
          {MENU.map((p) => (
            <Link key={p} href={PATH[p][lang]} aria-current={p === pagina ? "page" : undefined}>{t.menu[p]}</Link>
          ))}
        </nav>
        <Link href={PATH[pagina][lang === "it" ? "en" : "it"]} className="sx-lang">{t.otherLabel}</Link>
      </header>

      {pagina === "recensione" ? (
        <section className="sx-slide sx-talk sx-review">
          <h1>{t.reviewTitle}</h1>
          <p className="sx-talk-lead">{t.reviewLead}</p>
          <RecensioneForm lang={lang} fonte="sito" askEmail />
          <footer className="sx-foot">
            <p className="sx-adults">{t.adults}</p>
            <p>© {new Date().getFullYear()} Tipflow</p>
          </footer>
        </section>
      ) : pagina === "parla" ? (
        <section className="sx-slide sx-talk">
          <h1>{t.talkTitle}</h1>
          <p className="sx-talk-lead">{t.talkLead}</p>
          <div className="sx-talk-list">
            <button type="button" data-chat className="sx-talk-btn">
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
              <span><b>{t.talk.chat.title}</b><small><i className="sx-online" aria-hidden="true" />{t.talk.chat.note}</small></span>
            </button>
            {MOSTRA_WHATSAPP && whatsapp && (
              <a href={`/vai/whatsapp?da=sito&lang=${lang}`} className="sx-talk-btn" rel="noopener">
                <WaIcon />
                <span><b>{t.talk.whatsapp.title}</b><small>{t.talk.whatsapp.note}</small></span>
              </a>
            )}
            {email ? (
              <a href={email} className="sx-talk-btn">
                <MailIcon />
                <span><b>{t.talk.email.title}</b><small>{email.slice(7)}</small></span>
              </a>
            ) : (
              <span className="sx-talk-btn sx-talk-soon" aria-disabled="true">
                <MailIcon />
                <span><b>{t.talk.email.title}</b><small>{t.soon}</small></span>
              </span>
            )}
          </div>
          <footer className="sx-foot">
            <p className="sx-adults">{t.adults}</p>
            <p>© {new Date().getFullYear()} Tipflow</p>
          </footer>
        </section>
      ) : (<>

      {pagina === "home" && (<>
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
          <Filtro />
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
        <a href="#struttura" className="sx-doubt">{t.doubt} <span aria-hidden="true">↓</span></a>
      </section>

      </>)}

      {pagina === "home" ? (<>
      {/* 3 · Struttura del filtro (come sul retro della bustina) */}
      <section id="struttura" className="sx-slide sx-struct">
        <h2>{t.structTitle}</h2>
        <figure className="sx-struct-fig">
          <img src="/sito/filtro-sezione.png" alt={t.structAlt} width={934} height={156} />
          {[16, 40, 67, 95].map((x, i) => <span key={x} className="sx-struct-dot" style={{ left: `${x}%` }}>{i + 1}</span>)}
        </figure>
        <ol className="sx-struct-list">
          {t.struct.map(([titolo, testo], i) => (
            <li key={titolo}><span className="sx-struct-n">{i + 1}</span><b>{titolo}</b><small>{testo}</small></li>
          ))}
        </ol>
        <a href="#carbone" className="sx-next sx-next-in" aria-label={t.next}>↓</a>
      </section>

      {/* 4 · Perché il carbone attivo (scambiata con la struttura il 19 dic, fede) e invito alla pagina Acquista */}
      <section id="carbone" className="sx-slide sx-carbon">
        <div className="sx-why">
          <h3>{t.whyTitle}</h3>
          {t.why.map((p) => <p key={p}>{p}</p>)}
          <p className="sx-why-end">{t.whyEnd}</p>
        </div>
        <Link href={PATH.acquista[lang]} className="sx-buy sx-struct-cta">
          <span>{t.toShop}</span>
          <i aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </i>
        </Link>
        <footer className="sx-foot">
          <p className="sx-adults">{t.adults}</p>
          <p>
            {instagram && <><a href="/vai/instagram?da=sito">Instagram</a> · </>}
            © {new Date().getFullYear()} Tipflow
          </p>
        </footer>
      </section>
      </>) : (<>
      {/* Pagina Acquista (menu): frase finale, bustina 3D che gira, prezzo e pulsante bianco */}
      <section id="prova" className="sx-slide sx-try sx-try-page">
        <h2 className="sx-try-title">
          {t.tryTitle.map((riga) => <span key={riga}>{riga}</span>)}
        </h2>
        <p className="sx-try-sub">{t.trySub}</p>
        <Bustina3D alt={t.packAlt} />
        <p className="sx-spin" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {t.spin}
        </p>
        <div className="sx-offer">
          {buy && (
            <p className="sx-free">
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><circle cx="7" cy="17.5" r="1.6" fill="currentColor" /><circle cx="17" cy="17.5" r="1.6" fill="currentColor" /></svg>
              {t.freeBanner}
            </p>
          )}
          <p className="sx-offer-name">
            {t.product.split(" · ").map((parte, i) => <span key={parte}>{i > 0 && <i aria-hidden="true" />}{parte}</span>)}
            <span className="sx-offer-price"><i aria-hidden="true" />{price}</span>
          </p>
        </div>
        {buy ? (
          <>
            <Acquista
              one={{ href: buy.href, delivery: t.delivery(consegna) }}
              more={buyMore && { href: buyMore.href, delivery: t.deliveryFree }}
              t={{ buy: t.buy, one: t.one, onePrice: price, more: t.more, morePrice: t.freeShip }}
            />
            <p className="sx-secure">
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
              {t.secure} · Apple Pay · Google Pay
            </p>
            <button type="button" data-chat className="sx-ask">{t.question} <u>{t.chat}</u></button>
          </>
        ) : (
          <button type="button" data-chat className="sx-buy">
            <span>{t.chat}</span>
            <i aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </i>
          </button>
        )}
        <Link href={PATH.recensione[lang]} className="sx-review-link">✍️ {t.reviewLink}</Link>

        {reviews.length > 0 && <Recensioni title={t.reviewsTitle} reviews={reviews} verified={t.verified} lang={lang} />}

        <footer className="sx-foot">
          <p className="sx-adults">{t.adults}</p>
          <p>
            {instagram && <><a href="/vai/instagram?da=sito">Instagram</a> · </>}
            © {new Date().getFullYear()} Tipflow
          </p>
        </footer>
      </section>
      </>)}
      </>)}

      <AgeGate lang={lang} />
      <SitoChat lang={lang} />
      <ContaVisita />
    </div>
  );
}

// Le recensioni approvate da fede, con data e verifica. Mai email o altri dati di chi l'ha scritta.
function Recensioni({
  title,
  reviews,
  verified,
  lang,
}: {
  title: string;
  reviews: PublicReview[];
  verified: Record<PublicReview["verifica"], string>;
  lang: Lang;
}) {
  const date = new Intl.DateTimeFormat(lang === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
  return (
    <div className="sx-reviews">
      <h2>{title}</h2>
      {reviews.map((r) => (
        <article key={r.id} className="sx-rev">
          <p className="sx-rev-stars" aria-label={`${r.rating}/5`}>{"★".repeat(r.rating)}<span>{"★".repeat(5 - r.rating)}</span></p>
          <p className="sx-rev-body">{r.body}</p>
          <p className="sx-rev-meta">
            <b>{r.name}</b> · {date.format(new Date(r.created_at))}
            {verified[r.verifica] && <> · <span className="sx-rev-ok">✓ {verified[r.verifica]}</span></>}
          </p>
        </article>
      ))}
    </div>
  );
}

function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M4.5 19.5l1.1-3.6A8 8 0 1 1 8.4 18.6z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.2 8.6c.2-.4.5-.4.7-.4h.5c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .5-.1.6l-.4.5c.5 1 1.3 1.8 2.3 2.3l.5-.4c.2-.2.4-.2.6-.1l1.4.6c.3.1.4.3.4.5v.5c0 .2 0 .5-.4.7-.5.3-1.3.5-2.3.1a7.6 7.6 0 0 1-4.2-4.2c-.4-1-.2-1.8.1-2.3z" fill="currentColor" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 7.5l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
