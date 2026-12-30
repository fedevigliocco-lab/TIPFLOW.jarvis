"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { RecensioneForm } from "./RecensioneForm";

type Lang = "it" | "en";

const SPIN_SRC = "/prova/filtro-gira.webp";

// La pagina di chi ha scansionato il QR sui campioni, come nel disegno di fede:
// in alto il logo, sotto una finestra alla volta, sempre a schermo intero (non si scorre).
// 18+ → Finestra 1: il voto con le emoji, obbligatorio → Finestra 2: Sito web e Instagram (WhatsApp tolto finché Meta non è collegato).
const T = {
  it: {
    gateTitle: "Solo maggiorenni",
    gateText: "Tipflow è un prodotto per chi ha almeno 18 anni.",
    gateYes: "Ho 18 anni o più",
    gateNo: "No",
    gateBye: "Torna a trovarci quando avrai 18 anni.",
    voteTitle: "L'hai provato. Com'era?",
    voteHint: "Scegli un'emoji per continuare.",
    voteLabels: ["Non mi è piaciuto", "Così così", "Ok", "Mi è piaciuto", "Spacca"],
    linksTitle: "Grazie!",
    friendTitle: "Ciao!",
    linksHint: "Scopri Tipflow:",
    site: "Sito web",
    whatsapp: "WhatsApp",
    instagram: "Instagram",
    soon: "In arrivo",
    mailTitle: "Resta aggiornato",
    mailHint: "Lasciaci la tua email (facoltativa): ti scriviamo solo per novità e offerte Tipflow.",
    mailPlaceholder: "La tua email",
    mailSend: "Invia",
    giftTitle: "Sorpresa! 5 sticker TIPFLOW gratis",
    giftCode: "Il tuo codice regalo",
    giftHow: "Scrivilo in \"Codice regalo\" quando acquisti: gli sticker arrivano nel pacco.",
    mailBad: "Controlla l'email.",
    review: "Lascia una recensione",
    adults: "Solo maggiorenni (18+). Fumare nuoce gravemente alla salute.",
  },
  en: {
    gateTitle: "Adults only",
    gateText: "Tipflow is for people aged 18 or over.",
    gateYes: "I'm 18 or over",
    gateNo: "No",
    gateBye: "Come back when you're 18.",
    voteTitle: "You tried it. How was it?",
    voteHint: "Pick an emoji to continue.",
    voteLabels: ["Didn't like it", "Meh", "Okay", "Liked it", "Love it"],
    linksTitle: "Thanks!",
    friendTitle: "Hi!",
    linksHint: "Discover Tipflow:",
    site: "Website",
    whatsapp: "WhatsApp",
    instagram: "Instagram",
    soon: "Coming soon",
    mailTitle: "Stay in the loop",
    mailHint: "Leave your email (optional): we'll only write about Tipflow news and offers.",
    mailPlaceholder: "Your email",
    mailSend: "Send",
    giftTitle: "Surprise! 5 free TIPFLOW stickers",
    giftCode: "Your gift code",
    giftHow: "Enter it in \"Gift code\" when you buy: the stickers come in your parcel.",
    mailBad: "Check your email.",
    review: "Leave a review",
    adults: "Adults only (18+). Smoking seriously harms your health.",
  },
} as const;

const EMOJI = ["😕", "😐", "🙂", "😃", "🔥"];
const ADULT_KEY = "tipflow18";
const VOTED_KEY = "tipflowVoto";
const MAIL_KEY = "tipflowEmail";

export interface ProvaProps {
  code: string | null;
  initialLang: Lang;
  fromFriend: boolean;
  hasWhatsapp: boolean;
  hasInstagram: boolean;
}

function send(body: Record<string, unknown>): Promise<Response> {
  return fetch("/api/prova", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  });
}

function remember(key: string) {
  try {
    localStorage.setItem(key, "1");
  } catch {}
}

export function Prova(props: ProvaProps) {
  const [lang, setLang] = useState<Lang>(props.initialLang);
  const [gate, setGate] = useState<"ask" | "ok" | "no">("ask");
  // Chi arriva dal link di un amico non ha provato il filtro: niente voto, va dritto ai pulsanti.
  const [step, setStep] = useState<"voto" | "link" | "recensione">(props.fromFriend ? "link" : "voto");
  const [rating, setRating] = useState<number | null>(null);
  const [mail, setMail] = useState("");
  const [mailState, setMailState] = useState<"idle" | "sending" | "ok" | "bad">("idle");
  const [gift, setGift] = useState<string | null>(null);
  const t = T[lang];
  const from = props.code ? `?da=${props.code}` : "";

  useEffect(() => {
    try {
      if (localStorage.getItem(ADULT_KEY) === "1") setGate("ok");
      // Chi ha già votato da questo telefono, alla seconda scansione trova subito i pulsanti.
      if (localStorage.getItem(VOTED_KEY) === "1") setStep("link");
      // Chi ha già lasciato l'email ritrova il suo codice regalo.
      const saved = localStorage.getItem(MAIL_KEY);
      if (saved && saved.startsWith("TIP-")) {
        setGift(saved);
        setMailState("ok");
      }
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Il filtro fa un solo giro, quando la pagina si scopre (dopo il "18+"): prima carichiamo
  // l'animazione in silenzio, poi la mettiamo al posto della foto ferma e parte da capo.
  // Con "riduci movimento" attivo resta la foto ferma.
  const [spinUrl, setSpinUrl] = useState<string | null>(null);
  const [spin, setSpin] = useState(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let url: string | null = null;
    fetch(SPIN_SRC)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => setSpinUrl((url = URL.createObjectURL(b))))
      .catch(() => {});
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
  useEffect(() => {
    if (gate === "ok" && spinUrl) setSpin(true);
  }, [gate, spinUrl]);

  const confirmAdult = () => {
    remember(ADULT_KEY);
    setGate("ok");
  };

  const vote = (r: number) => {
    if (rating) return;
    setRating(r);
    remember(VOTED_KEY);
    void send({ type: "voto", code: props.code, lang, rating: r });
    // Un attimo per vedere l'emoji scelta, poi la finestra 2.
    setTimeout(() => setStep("link"), 700);
  };

  const sendMail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mailState === "sending") return;
    setMailState("sending");
    try {
      const res = await send({ type: "email", code: props.code, lang, email: mail });
      const data = (await res.json()) as { ok?: boolean; codice?: string };
      if (!res.ok || !data.codice) throw new Error();
      try {
        localStorage.setItem(MAIL_KEY, data.codice);
      } catch {}
      setGift(data.codice);
      setMailState("ok");
    } catch {
      setMailState("bad");
    }
  };

  // WhatsApp (23 dic, fede): fede lo gestisce a mano dall'app; sta qui sulla pagina del QR, non sul sito.
  // Icone a linea come sul retro della bustina.
  const links: { key: string; label: string; sub?: string; href: string | null; icon: React.ReactNode }[] = [
    { key: "sito", label: t.site, href: `/vai/sito${from}`, icon: <GlobeIcon /> },
    { key: "whatsapp", label: t.whatsapp, href: props.hasWhatsapp ? `/vai/whatsapp${from}` : null, icon: <WaIcon /> },
    { key: "instagram", label: t.instagram, href: props.hasInstagram ? `/vai/instagram${from}` : null, icon: <InstagramIcon /> },
  ];

  return (
    <div className="p p-lock">
      <div className="p-bg" aria-hidden="true" />
      <header className="p-band">
        <div className="p-band-top">
          <Image src="/logo.png" alt="Tipflow" width={180} height={59} priority className={gate === "ok" ? "p-logo go" : "p-logo"} />
          <button className="p-lang" onClick={() => setLang(lang === "it" ? "en" : "it")}>
            {lang === "it" ? "EN" : "IT"}
          </button>
        </div>
        <div className={spin ? "p-spin go" : "p-spin"}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={spin && spinUrl ? spinUrl : "/prova/filtro.png"} alt="" width={880} height={147} className="p-filter" fetchPriority="high" />
        </div>
      </header>

      <main className="p-window">
        {step === "voto" ? (
          <section key="voto" className="p-card p-step" aria-labelledby="p-voto">
            <p className="p-num">1 / 2</p>
            <h2 id="p-voto">{t.voteTitle}</h2>
            <p className="p-hint">{t.voteHint}</p>
            <div className="p-vote" role="radiogroup" aria-label={t.voteTitle}>
              {EMOJI.map((emoji, i) => (
                <button
                  key={emoji}
                  role="radio"
                  aria-checked={rating === i + 1}
                  aria-label={t.voteLabels[i]}
                  className={rating === i + 1 ? "on" : rating ? "off" : undefined}
                  onClick={() => vote(i + 1)}
                >
                  <span>{emoji}</span>
                </button>
              ))}
            </div>
            <p className="p-vote-label">{rating ? t.voteLabels[rating - 1] : " "}</p>
          </section>
        ) : step === "recensione" ? (
          <section key="recensione" className="p-step p-links p-review">
            <RecensioneForm lang={lang} fonte="qr" code={props.code} initialRating={rating} onBack={() => setStep("link")} />
          </section>
        ) : (
          <section key="link" className="p-step p-links" aria-labelledby="p-link">
            {!props.fromFriend && <p className="p-num">2 / 2</p>}
            <h2 id="p-link">{props.fromFriend ? t.friendTitle : t.linksTitle}</h2>
            <p className="p-hint">{t.linksHint}</p>
            {links.map((l) =>
              l.href ? (
                <a key={l.key} href={l.href} className="p-btn p-big p-ico">
                  <span className="p-ico-row">{l.icon}{l.label}</span>
                  {l.sub && <small>{l.sub}</small>}
                </a>
              ) : (
                <span key={l.key} className="p-btn p-big p-off p-ico" aria-disabled="true">
                  <span className="p-ico-row">{l.icon}{l.label}</span>
                  <small>{t.soon}</small>
                </span>
              ),
            )}
            {/* Recensioni (23 dic, fede): il pulsante è visibile a tutti, le recensioni restano nascoste finché fede non le approva. */}
            {!props.fromFriend && (
              <button type="button" className="p-btn p-review-btn" onClick={() => setStep("recensione")}>
                ✍️ {t.review}
              </button>
            )}
            {/* Email facoltativa per ricontattare (19 dic, fede): si può ignorare, i pulsanti sopra funzionano comunque. */}
            <form className="p-mail" onSubmit={sendMail}>
              {mailState === "ok" && gift ? (
                // Il regalo si scopre solo dopo l'email (19 dic, fede): prima non se ne parla.
                <div className="p-gift" role="status" ref={(el) => el?.scrollIntoView({ block: "nearest" })}>
                  <p className="p-gift-title">🎁 {t.giftTitle}</p>
                  <p className="p-gift-label">{t.giftCode}</p>
                  <p className="p-gift-code">{gift}</p>
                  <p className="p-gift-how">{t.giftHow}</p>
                </div>
              ) : (
                <>
                  <p className="p-mail-title">{t.mailTitle}</p>
                  <p className="p-mail-hint">{t.mailHint}</p>
                  <div className="p-mail-row">
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      maxLength={200}
                      placeholder={t.mailPlaceholder}
                      aria-label={t.mailPlaceholder}
                      value={mail}
                      onChange={(e) => {
                        setMail(e.target.value);
                        if (mailState === "bad") setMailState("idle");
                      }}
                    />
                    <button type="submit" disabled={mailState === "sending"}>{t.mailSend}</button>
                  </div>
                  {mailState === "bad" && <p className="p-mail-bad">{t.mailBad}</p>}
                </>
              )}
            </form>
          </section>
        )}
      </main>

      <footer className="p-foot p-foot-lock">
        <p className="p-adults">{t.adults}</p>
      </footer>

      {gate !== "ok" && (
        <div className="p-gate" role="dialog" aria-modal="true" aria-labelledby="p-gate-title">
          <div>
            <Image src="/logo.png" alt="Tipflow" width={180} height={59} priority />
            <h2 id="p-gate-title">{t.gateTitle}</h2>
            {gate === "ask" ? (
              <>
                <p>{t.gateText}</p>
                <button className="p-btn p-primary" onClick={confirmAdult}>{t.gateYes}</button>
                <button className="p-btn p-ghost" onClick={() => setGate("no")}>{t.gateNo}</button>
              </>
            ) : (
              <p>{t.gateBye}</p>
            )}
            <button className="p-lang p-gate-lang" onClick={() => setLang(lang === "it" ? "en" : "it")}>
              {lang === "it" ? "English" : "Italiano"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" strokeLinejoin="round" />
    </svg>
  );
}

function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M4.5 19.5l1.1-3.6A8 8 0 1 1 8.4 18.6z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.2 8.6c.2-.4.5-.4.7-.4h.5c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .5-.1.6l-.4.5c.5 1 1.3 1.8 2.3 2.3l.5-.4c.2-.2.4-.2.6-.1l1.4.6c.3.1.4.3.4.5v.5c0 .2 0 .5-.4.7-.5.3-1.3.5-2.3.1a7.6 7.6 0 0 1-4.2-4.2c-.4-1-.2-1.8.1-2.3z" fill="currentColor" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
