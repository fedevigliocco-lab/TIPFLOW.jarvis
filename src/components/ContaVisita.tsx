"use client";

import { useEffect } from "react";

// Conta chi apre il sito (una volta per scheda) e chi tocca Acquista: servono a Jarvis > Test mercato.
// sendBeacon parte anche mentre il telefono sta già andando su Stripe.
function beacon(kind: "pagina" | "acquista") {
  const body = JSON.stringify({ kind });
  try {
    if (navigator.sendBeacon?.("/api/visita", new Blob([body], { type: "application/json" }))) return;
  } catch {}
  void fetch("/api/visita", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
}

export function ContaVisita() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("tipflowVisita") !== "1") {
        sessionStorage.setItem("tipflowVisita", "1");
        beacon("pagina");
      }
    } catch {
      beacon("pagina");
    }
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-acquista]")) beacon("acquista");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
