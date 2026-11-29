"use client";

import { useEffect, useState } from "react";

// La barra WhatsApp fissa in basso sul telefono: compare solo quando il pulsante dell'apertura è uscito dallo schermo,
// così non ci sono mai due pulsanti verdi uno sopra l'altro.
export function WaBar({ label }: { label: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const target = document.querySelector(".s-hero .s-cta");
    const last = document.querySelector("#come .s-cta");
    if (!target) return;
    let heroGone = false;
    let lastVisible = false;
    const update = () => setShow(heroGone && !lastVisible);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === target) heroGone = !e.isIntersecting && e.boundingClientRect.top < 0;
        if (e.target === last) lastVisible = e.isIntersecting;
      }
      update();
    });
    io.observe(target);
    if (last) io.observe(last);
    return () => io.disconnect();
  }, []);

  return (
    <div className={show ? "s-bar on" : "s-bar"} aria-hidden={!show}>
      <a href="/vai/whatsapp?da=sito-barra" className="s-btn s-primary s-wa" tabIndex={show ? 0 : -1}>{label}</a>
    </div>
  );
}
