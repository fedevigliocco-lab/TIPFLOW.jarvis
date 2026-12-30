"use client";

import { useState } from "react";

type Lang = "it" | "en";

// Il modulo per lasciare una recensione (23 dic 2026, fede): pagina del QR e pagina /recensione del sito.
// La recensione arriva in Jarvis nascosta; sul sito compare solo se fede la approva.
const T = {
  it: {
    title: "Lascia una recensione",
    stars: "Quante stelle?",
    starLabel: (n: number) => `${n} ${n === 1 ? "stella" : "stelle"}`,
    name: "Il tuo nome",
    namePh: "Es. Marco R.",
    body: "La tua recensione",
    bodyPh: "Com'è stato provarlo?",
    email: "Email (facoltativa)",
    emailHint: "Se hai comprato su tipflowfilters.com, usa la stessa email: la recensione risulta verificata. Non verrà mai pubblicata.",
    send: "Invia recensione",
    sending: "Invio…",
    thanks: "Grazie!",
    thanksText: "La tua recensione è arrivata. La leggiamo e la pubblichiamo dopo un controllo.",
    bad: "Controlla i campi: stelle, nome e qualche parola.",
    many: "Hai già inviato diverse recensioni oggi. Riprova domani.",
    back: "Indietro",
  },
  en: {
    title: "Leave a review",
    stars: "How many stars?",
    starLabel: (n: number) => `${n} ${n === 1 ? "star" : "stars"}`,
    name: "Your name",
    namePh: "E.g. Mark R.",
    body: "Your review",
    bodyPh: "How was it?",
    email: "Email (optional)",
    emailHint: "If you bought on tipflowfilters.com, use the same email: your review shows as verified. It will never be published.",
    send: "Send review",
    sending: "Sending…",
    thanks: "Thank you!",
    thanksText: "Your review has arrived. We read it and publish it after a check.",
    bad: "Check the fields: stars, name and a few words.",
    many: "You've already sent several reviews today. Try again tomorrow.",
    back: "Back",
  },
} as const;

export function RecensioneForm({
  lang,
  fonte,
  code = null,
  initialRating = null,
  askEmail = false,
  onBack,
}: {
  lang: Lang;
  fonte: "qr" | "sito";
  code?: string | null;
  initialRating?: number | null;
  askEmail?: boolean;
  onBack?: () => void;
}) {
  const t = T[lang];
  const [rating, setRating] = useState<number | null>(initialRating);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "ok" | "bad" | "many">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    if (!rating || name.trim().length < 2 || body.trim().length < 3) {
      setState("bad");
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/recensione", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fonte, code, lang, name, rating, body, email: askEmail ? email : null, sito_web: trap }),
      });
      if (res.status === 429) return setState("many");
      if (!res.ok) throw new Error();
      setState("ok");
    } catch {
      setState("bad");
    }
  };

  if (state === "ok") {
    return (
      <div className="rv rv-done" role="status">
        <p className="rv-title">{t.thanks}</p>
        <p className="rv-hint">{t.thanksText}</p>
        {onBack && <button type="button" className="rv-back" onClick={onBack}>{t.back}</button>}
      </div>
    );
  }

  return (
    <form className="rv" onSubmit={submit} noValidate>
      <p className="rv-title">{t.title}</p>
      <div className="rv-stars" role="radiogroup" aria-label={t.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={t.starLabel(n)}
            className={rating && n <= rating ? "on" : undefined}
            onClick={() => {
              setRating(n);
              if (state === "bad") setState("idle");
            }}
          >
            ★
          </button>
        ))}
      </div>
      <label className="rv-field">
        <span>{t.name}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" placeholder={t.namePh} required />
      </label>
      <label className="rv-field">
        <span>{t.body}</span>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1500} rows={4} placeholder={t.bodyPh} required />
      </label>
      {askEmail && (
        <label className="rv-field">
          <span>{t.email}</span>
          <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
          <small>{t.emailHint}</small>
        </label>
      )}
      {/* Nascosto alle persone: se è pieno, è un robot. */}
      <input className="rv-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} name="sito_web" />
      {state === "bad" && <p className="rv-bad">{t.bad}</p>}
      {state === "many" && <p className="rv-bad">{t.many}</p>}
      <div className="rv-actions">
        {onBack && <button type="button" className="rv-back" onClick={onBack}>{t.back}</button>}
        <button type="submit" className="rv-send" disabled={state === "sending"}>{state === "sending" ? t.sending : t.send}</button>
      </div>
    </form>
  );
}
