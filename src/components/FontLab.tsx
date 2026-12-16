"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FontChoice, FontRole } from "@/lib/fonts";

const ROLES: { role: FontRole; title: string; sample: string; hint: string }[] = [
  { role: "titoli", title: "Titoli", sample: "PROVALO", hint: "Come si usa, Perché il carbone attivo, la frase finale, il prezzo." },
  { role: "etichette", title: "Menu ed etichette", sample: "ACQUISTA", hint: "Il menu in alto, il pulsante Acquista, Chiudi qui, Provalo e facci sapere." },
  { role: "testo", title: "Testo", sample: "Monouso, preciso.", hint: "Le descrizioni e i paragrafi." },
];

const PAGES = [
  { id: "home", label: "Apertura", path: "/" },
  { id: "come", label: "Come si usa", path: "/#come" },
  { id: "prova", label: "Acquista", path: "/acquista" },
  { id: "parla", label: "Parla con noi", path: "/parla-con-noi" },
];

// La sala prove dei font: tre righe di scelte (ogni scelta scritta nel suo font) e il sito vero
// in un riquadro accanto, ricaricato con i font scelti nell'indirizzo (?font_titoli=...), senza salvare.
export function FontLab({
  choices,
  initial,
  save,
}: {
  choices: Record<FontRole, FontChoice[]>;
  initial: Record<FontRole, string>;
  save: (formData: FormData) => Promise<void>;
}) {
  const [picked, setPicked] = useState(initial);
  const [page, setPage] = useState(PAGES[0]);
  const [device, setDevice] = useState<"telefono" | "computer">("telefono");
  // L'iframe ha le misure vere del dispositivo e si rimpicciolisce per stare nel riquadro.
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const size = device === "telefono" ? { w: 390, h: 800 } : { w: 1440, h: 900 };
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    // Sul telefono l'anteprima resta in alto e occupa metà schermo, così si vede mentre si scelgono i font.
    const fit = () => {
      const maxH = window.innerWidth < 960 ? window.innerHeight * 0.46 : Infinity;
      setScale(Math.min(1, (el.parentElement?.clientWidth ?? el.clientWidth) / size.w, maxH / size.h));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.w]);
  const changed = (Object.keys(picked) as FontRole[]).some((r) => picked[r] !== initial[r]);

  const src = useMemo(() => {
    const [path, hash] = page.path.split("#");
    const q = new URLSearchParams({ font_titoli: picked.titoli, font_etichette: picked.etichette, font_testo: picked.testo });
    return `${path}?${q}${hash ? `#${hash}` : ""}`;
  }, [picked, page]);

  return (
    <div className="fl">
      <div className="fl-controls">
        {ROLES.map(({ role, title, sample, hint }) => (
          <section key={role} className="card fl-role">
            <h3>{title}</h3>
            <p className="meta">{hint}</p>
            <div className="fl-chips">
              {choices[role].map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  className={picked[role] === c.id ? "fl-chip on" : "fl-chip"}
                  onClick={() => setPicked((p) => ({ ...p, [role]: c.id }))}
                  title={c.note}
                >
                  <span className="fl-sample" style={{ fontFamily: c.id === "sistema" ? "system-ui, sans-serif" : `var(--f-${c.id})` }}>
                    {sample}
                  </span>
                  <span className="fl-name">{c.label}{i === 0 || c.id === initial[role] ? <em>{c.id === initial[role] ? " · online" : ""}</em> : null}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
        <form action={save} className="fl-save">
          {(Object.keys(picked) as FontRole[]).map((r) => <input key={r} type="hidden" name={r} value={picked[r]} />)}
          <button className="btn primary" disabled={!changed}>Salva e pubblica</button>
          <button type="button" className="btn" disabled={!changed} onClick={() => setPicked(initial)}>Torna a quelli online</button>
        </form>
      </div>

      <div className="fl-preview">
        <div className="fl-tabs">
          {PAGES.map((p) => (
            <button key={p.id} type="button" className={page.id === p.id ? "on" : undefined} onClick={() => setPage(p)}>{p.label}</button>
          ))}
          <span />
          <button type="button" className={device === "telefono" ? "on" : undefined} onClick={() => setDevice("telefono")}>Telefono</button>
          <button type="button" className={device === "computer" ? "on" : undefined} onClick={() => setDevice("computer")}>Computer</button>
        </div>
        <div ref={frame} className={`fl-frame ${device}`} style={{ width: size.w * scale, height: size.h * scale }}>
          <iframe
            key={device}
            src={src}
            title="Anteprima del sito"
            style={{ width: size.w, height: size.h, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </div>
  );
}
