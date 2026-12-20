"use client";

import { useState } from "react";

// Slide 3: scelta 1 pacco / 2+ pacchi prima di "Acquista". Da 2 pacchi la consegna è gratis,
// con un secondo Payment Link per zona (senza spedizione, quantità minima 2 scelta su Stripe).
export default function Acquista({
  one,
  more,
  t,
}: {
  one: { href: string; delivery: string };
  more: { href: string; delivery: string } | null;
  t: { buy: string; one: string; onePrice: string; more: string; morePrice: string };
}) {
  const [multi, setMulti] = useState(false);
  const scelta = multi && more ? more : one;
  return (
    <>
      {more && (
        <div className="sx-qty" role="radiogroup">
          <button type="button" role="radio" aria-checked={!multi} className={multi ? "" : "on"} onClick={() => setMulti(false)}>
            <b>{t.one}</b>
            <small>{t.onePrice}</small>
          </button>
          <button type="button" role="radio" aria-checked={multi} className={multi ? "on" : ""} onClick={() => setMulti(true)}>
            <b>{t.more}</b>
            <small>{t.morePrice}</small>
          </button>
        </div>
      )}
      <p className="sx-offer-ship">{scelta.delivery}</p>
      <a href={scelta.href} className="sx-buy" rel="noopener" data-acquista>
        <span>{t.buy}</span>
        <i aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </i>
      </a>
    </>
  );
}
