"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Lang = "it" | "en";
type Msg = { id: number; from: "tu" | "tipflow"; text: string; at: string; pending?: boolean };

// La chat del sito: si parla con il customer care di Tipflow (l'agente Assistenza, 24/7) come su WhatsApp.
// Si apre dal pulsantino in basso a destra o da qualsiasi elemento con data-chat (es. "Scrivici" nella slide 3).
// La conversazione resta sul telefono del cliente (localStorage): se torna, la ritrova con le risposte arrivate nel frattempo.
const T = {
  it: {
    open: "Chat",
    title: "Franco",
    status: "Customer care TIPFLOW · online 24/7",
    // Presentazione del customer care (fede, 19 dic 2026): un nome, Franco (scelto da fede al posto di Flo), per dare professionalità e fiducia.
    hello: "Ciao, sono Franco del customer care TIPFLOW 👋\nTi seguo 24 ore su 24 su prodotto, prezzi, consegna e ordini, e se serve coinvolgo subito il resto del team. Dimmi pure.",
    placeholder: "Scrivi un messaggio",
    send: "Invia",
    close: "Chiudi la chat",
    typing: "sta scrivendo",
    error: "Messaggio non inviato. Controlla la connessione e riprova.",
    retry: "Riprova",
    pay: "Vai al pagamento sicuro",
    ai: "Rispondiamo con l'aiuto di un assistente automatico. Il team TIPFLOW legge tutte le chat.",
    newMsg: "Nuovo messaggio",
  },
  en: {
    open: "Chat",
    title: "Franco",
    status: "TIPFLOW customer care · online 24/7",
    hello: "Hi, I'm Franco from TIPFLOW customer care 👋\nI'm here 24/7 for product, prices, delivery and orders, and I loop in the rest of the team whenever needed. Go ahead.",
    placeholder: "Write a message",
    send: "Send",
    close: "Close chat",
    typing: "typing",
    error: "Message not sent. Check your connection and try again.",
    retry: "Retry",
    pay: "Go to secure checkout",
    ai: "We reply with the help of an automated assistant. The TIPFLOW team reads every chat.",
    newMsg: "New message",
  },
} as const;

const ID_KEY = "tipflow-chat";
const SEEN_KEY = "tipflow-chat-seen";

const load = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

// Link cliccabili; il link di Stripe diventa un pulsante "Vai al pagamento sicuro".
function Text({ text, pay }: { text: string; pay: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (!/^https?:\/\//.test(p)) return <span key={i}>{p.replace(/\*([^*\n]+)\*/g, "$1")}</span>;
        const url = p.replace(/[.,;:!?]+$/, "");
        let label = url;
        try {
          const u = new URL(url);
          if (/(^|\.)stripe\.com$/.test(u.hostname)) {
            return (
              <a key={i} href={url} className="cx-pay" target="_blank" rel="noopener noreferrer">
                {pay} <span aria-hidden="true">→</span>
              </a>
            );
          }
          label = (u.hostname + u.pathname).replace(/\/$/, "");
        } catch {}
        return (
          <a key={i} href={url} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        );
      })}
    </>
  );
}

export function SitoChat({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [adult, setAdult] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(0); // richieste in corso: finché > 0 "sta scrivendo"
  const [failed, setFailed] = useState<string | null>(null);
  const [unread, setUnread] = useState(false);
  const [ctaVisible, setCtaVisible] = useState(false); // "Scrivici" è a schermo: il pulsantino in basso non serve

  const idRef = useRef<string | null>(null);
  const lastIdRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const merge = useCallback((incoming: Msg[]) => {
    if (incoming.length === 0) return;
    setMessages((prev) => {
      const known = new Set(prev.filter((m) => !m.pending).map((m) => m.id));
      const fresh = incoming.filter((m) => !known.has(m.id));
      if (fresh.length === 0) return prev;
      // I messaggi del cliente ancora "in volo" vengono sostituiti da quelli salvati.
      const sentTexts = fresh.filter((m) => m.from === "tu").map((m) => m.text);
      const kept = prev.filter((m) => !(m.pending && sentTexts.includes(m.text)));
      return [...kept, ...fresh].sort((a, b) => (a.pending ? 1 : 0) - (b.pending ? 1 : 0) || a.id - b.id);
    });
    lastIdRef.current = Math.max(lastIdRef.current, ...incoming.map((m) => m.id));
  }, []);

  const fetchNew = useCallback(async () => {
    const id = idRef.current;
    if (!id) return [] as Msg[];
    const res = await fetch(`/api/chat?id=${id}&after=${lastIdRef.current}`, { cache: "no-store" }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { messages?: Msg[]; gone?: boolean } | null;
    if (data?.gone) {
      idRef.current = null;
      try {
        localStorage.removeItem(ID_KEY);
      } catch {}
      return [];
    }
    merge(data?.messages ?? []);
    return data?.messages ?? [];
  }, [merge]);

  // 18+ (come il resto del sito), poi recupera la chat di prima e segnala le risposte non lette.
  useEffect(() => {
    const ok = () => setAdult(true);
    if (load("tipflow18") === "1") ok();
    window.addEventListener("tipflow18", ok);
    idRef.current = load(ID_KEY);
    if (idRef.current) {
      fetchNew().then((msgs) => {
        const seen = Number(load(SEEN_KEY) ?? 0);
        if (msgs.some((m) => m.from === "tipflow" && m.id > seen)) setUnread(true);
      });
    }
    // Qualsiasi pulsante con data-chat apre la chat.
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-chat]");
      if (!el) return;
      e.preventDefault();
      setOpen(true);
    };
    document.addEventListener("click", onClick);
    // Quando "Scrivici" della slide 3 è a schermo, il pulsantino Chat si nasconde (non si sovrappongono).
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
      setCtaVisible(seen.size > 0);
    });
    document.querySelectorAll("[data-chat]").forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      window.removeEventListener("tipflow18", ok);
      document.removeEventListener("click", onClick);
    };
  }, [fetchNew]);

  // Chat aperta: niente scroll della pagina sotto, altezza giusta con la tastiera del telefono, controllo delle risposte di fede.
  useEffect(() => {
    if (!open) return;
    setUnread(false);
    const root = document.documentElement;
    const vv = window.visualViewport;
    const fit = () => root.style.setProperty("--cx-h", `${vv ? vv.height : window.innerHeight}px`);
    fit();
    vv?.addEventListener("resize", fit);
    const prevOverflow = document.body.style.overflow;
    if (window.matchMedia("(max-width: 640px)").matches) document.body.style.overflow = "hidden";
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchNew();
    }, 8000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    if (window.matchMedia("(min-width: 641px)").matches) inputRef.current?.focus();
    return () => {
      vv?.removeEventListener("resize", fit);
      document.body.style.overflow = prevOverflow;
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, fetchNew]);

  // Sempre in fondo all'ultimo messaggio; quello che è a schermo conta come letto.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    if (open) save(SEEN_KEY, String(lastIdRef.current));
  }, [messages, sending, open]);

  const send = async (raw: string) => {
    const text = raw.trim().slice(0, 1000);
    if (!text) return;
    setFailed(null);
    setDraft("");
    const temp: Msg = { id: Date.now(), from: "tu", text, at: new Date().toISOString(), pending: true };
    setMessages((prev) => [...prev, temp]);
    setSending((n) => n + 1);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: idRef.current, text, lang, after: lastIdRef.current }),
      });
      const data = (await res.json().catch(() => null)) as { id?: string; messages?: Msg[]; limit?: string } | null;
      if (data?.id && data.id !== idRef.current) {
        idRef.current = data.id;
        save(ID_KEY, data.id);
      }
      if (data?.limit) {
        setMessages((prev) => prev.filter((m) => m !== temp));
        setFailed(data.limit);
        return;
      }
      if (!res.ok || !data) throw new Error(String(res.status));
      merge(data.messages ?? []);
    } catch {
      setMessages((prev) => prev.filter((m) => m !== temp));
      setDraft(text);
      setFailed(t.error);
    } finally {
      setSending((n) => n - 1);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Invio manda (da computer); Maiusc+Invio va a capo. Sul telefono si usa il pulsante.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) {
      e.preventDefault();
      send(draft);
    }
  };

  const fmt = (iso: string) => new Date(iso).toLocaleTimeString(lang === "en" ? "en-GB" : "it-IT", { hour: "2-digit", minute: "2-digit" });

  if (!adult) return null;

  return (
    <>
      {!open && !ctaVisible && (
        <button type="button" className="cx-launch" onClick={() => setOpen(true)} aria-label={unread ? `${t.open} · ${t.newMsg}` : t.open}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          <span>{t.open}</span>
          {unread && <i className="cx-dot" aria-hidden="true" />}
        </button>
      )}

      {open && (
        <div className="cx" role="dialog" aria-modal="true" aria-label={t.title}>
          <header className="cx-head">
            <span className="cx-avatar" aria-hidden="true" />
            <div className="cx-who">
              <strong>{t.title}</strong>
              <span><i className="cx-online" aria-hidden="true" />{t.status}</span>
            </div>
            <button type="button" className="cx-close" onClick={() => setOpen(false)} aria-label={t.close}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </header>

          <div className="cx-list" ref={listRef} aria-live="polite">
            <div className="cx-row tipflow">
              <p className="cx-bubble">{t.hello}</p>
            </div>
            {messages.map((m) => (
              <div key={`${m.pending ? "p" : "m"}${m.id}`} className={`cx-row ${m.from}${m.pending ? " pending" : ""}`}>
                <p className="cx-bubble">
                  <Text text={m.text} pay={t.pay} />
                  <time>{fmt(m.at)}</time>
                </p>
              </div>
            ))}
            {sending > 0 && (
              <div className="cx-row tipflow cx-wait">
                <p className="cx-bubble cx-typing" aria-label={t.typing}>
                  <i /><i /><i />
                </p>
              </div>
            )}
            {failed && (
              <p className="cx-error" role="alert">{failed}</p>
            )}
          </div>

          <form
            className="cx-form"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={t.placeholder}
              rows={1}
              maxLength={1000}
              enterKeyHint="send"
              aria-label={t.placeholder}
            />
            <button type="submit" className="cx-send" disabled={!draft.trim()} aria-label={t.send}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </form>
          <p className="cx-ai">{t.ai}</p>
        </div>
      )}
    </>
  );
}
