import Link from "next/link";
import { FontLab } from "@/components/FontLab";
import { getDb } from "@/lib/db";
import { FONT_CHOICES, FONT_KEYS, FONT_VARIABLES, fontId } from "@/lib/fonts";
import { getSettings } from "@/lib/qr";
import { saveFonts } from "./actions";

// Jarvis > Impostazioni > Font del sito: si provano i font con l'anteprima del sito accanto,
// e con Salva vanno online subito (niente PR, niente nuovo deploy).
export default async function FontDelSito({ searchParams }: { searchParams: Promise<{ salvato?: string }> }) {
  const { salvato } = await searchParams;
  const settings = await getSettings(await getDb());
  const current = {
    titoli: fontId("titoli", settings[FONT_KEYS.titoli]),
    etichette: fontId("etichette", settings[FONT_KEYS.etichette]),
    testo: fontId("testo", settings[FONT_KEYS.testo]),
  };
  return (
    <div className={FONT_VARIABLES}>
      <p className="meta"><Link href="/impostazioni#sito">← Impostazioni</Link></p>
      <h1>Font del sito</h1>
      <p className="lead">Tocca un font: l&apos;anteprima del sito cambia subito. Quando ti piace, Salva e va online.</p>
      {salvato && <div className="notice">Salvato. È già online su tipflowfilters.com.</div>}
      <FontLab choices={FONT_CHOICES} initial={current} save={saveFonts} />
    </div>
  );
}
