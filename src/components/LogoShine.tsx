"use client";

import { useEffect, useState } from "react";

// Il logo Tipflow in alta definizione con un riflesso che passa UNA volta, poi resta fermo.
// Parte quando il visitatore ha confermato i 18 anni (subito, se l'aveva già fatto).
export function LogoShine() {
  const [go, setGo] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("tipflow18") === "1") setGo(true);
    } catch {}
    const start = () => setGo(true);
    window.addEventListener("tipflow18", start);
    return () => window.removeEventListener("tipflow18", start);
  }, []);

  return (
    <h1 className={go ? "sx-logo go" : "sx-logo"}>
      <span className="sx-logo-mark" aria-hidden="true" />
      <span className="sx-sr">Tipflow</span>
    </h1>
  );
}
