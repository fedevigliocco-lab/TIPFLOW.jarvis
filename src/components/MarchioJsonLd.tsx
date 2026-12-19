// Dati strutturati per Google (19 dic 2026, fede): nome del sito e logo del marchio,
// così nei risultati di ricerca compare TIPFLOW con il suo logo. L'icona accanto al link è la favicon (src/app/icon.png).
const SITO = "https://tipflowfilters.com";

const DATI = [
  { "@context": "https://schema.org", "@type": "WebSite", name: "TIPFLOW", alternateName: "Tipflow", url: `${SITO}/` },
  { "@context": "https://schema.org", "@type": "Organization", name: "TIPFLOW", url: `${SITO}/`, logo: `${SITO}/sito/logo-quadrato.png` },
];

export function MarchioJsonLd() {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(DATI) }} />;
}
