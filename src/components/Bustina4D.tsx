"use client";

import { useEffect, useRef, useState } from "react";

// La bustina della slide 3 in 3D: quando entra nello schermo ruota UNA volta
// verso il visitatore con un riflesso che passa sul film, poi resta ferma.
export function Bustina4D({ alt }: { alt: string }) {
  const ref = useRef<HTMLElement>(null);
  const [go, setGo] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) { setGo(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setGo(true); io.disconnect(); }
    }, { threshold: 0.45 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <figure ref={ref} className={done ? "sx-pack done" : go ? "sx-pack go" : "sx-pack"}>
      {/* La prospettiva finale è già nell'immagine: a fine movimento resta senza trasformazioni, quindi nitida. */}
      <div className="sx-pack-3d" onAnimationEnd={(e) => { if (e.animationName === "sx-pack-in") setDone(true); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sito/bustina-4d.webp" alt={alt} width={620} height={1101} />
        <span className="sx-pack-shine" aria-hidden="true" />
      </div>
      <span className="sx-pack-floor" aria-hidden="true" />
    </figure>
  );
}
