import {
  Anton,
  Archivo,
  Archivo_Black,
  Barlow_Condensed,
  Bebas_Neue,
  Big_Shoulders,
  DM_Sans,
  Inter,
  Manrope,
  Oswald,
  Permanent_Marker,
  Saira_Extra_Condensed,
  Space_Grotesk,
  Teko,
  Unbounded,
} from "next/font/google";

// I font del sito, scelti da fede in Jarvis > Impostazioni > Font del sito (anteprima dal vivo).
// Tutti ospitati sul nostro dominio da next/font (niente richieste a Google dal browser del visitatore):
// il browser scarica solo i font davvero usati. Ogni font espone una variabile CSS --f-<id>.
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--f-anton", preload: false });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--f-bebas", preload: false });
const oswald = Oswald({ subsets: ["latin"], weight: ["500", "700"], variable: "--f-oswald", preload: false });
const archivoBlack = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--f-archivo-black", preload: false });
const bigShoulders = Big_Shoulders({ subsets: ["latin"], weight: ["700", "900"], variable: "--f-big-shoulders", preload: false });
const teko = Teko({ subsets: ["latin"], weight: ["500", "600"], variable: "--f-teko", preload: false });
const saira = Saira_Extra_Condensed({ subsets: ["latin"], weight: ["600", "800"], variable: "--f-saira", preload: false });
const unbounded = Unbounded({ subsets: ["latin"], weight: ["600", "800"], variable: "--f-unbounded", preload: false });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--f-marker", preload: false });
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["500", "600"], variable: "--f-barlow", preload: false });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--f-space-grotesk", preload: false });
const archivo = Archivo({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--f-archivo", preload: false });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--f-inter", preload: false });
const manrope = Manrope({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--f-manrope", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--f-dm-sans", preload: false });

export const FONT_VARIABLES = [anton, bebas, oswald, archivoBlack, bigShoulders, teko, saira, unbounded, marker, barlow, spaceGrotesk, archivo, inter, manrope, dmSans]
  .map((f) => f.variable)
  .join(" ");

export type FontRole = "titoli" | "etichette" | "testo";

export interface FontChoice {
  id: string;
  label: string;
  note: string;
}

// Le scelte per ogni ruolo, la prima è quella di oggi.
export const FONT_CHOICES: Record<FontRole, FontChoice[]> = {
  titoli: [
    { id: "anton", label: "Anton", note: "street premium, condensato (attuale)" },
    { id: "bebas", label: "Bebas Neue", note: "poster, più sottile" },
    { id: "oswald", label: "Oswald", note: "condensato, più classico" },
    { id: "big-shoulders", label: "Big Shoulders", note: "industriale, molto alto" },
    { id: "saira", label: "Saira Extra Condensed", note: "sportivo, tagliente" },
    { id: "teko", label: "Teko", note: "tecnico, squadrato" },
    { id: "archivo-black", label: "Archivo Black", note: "largo e pesante" },
    { id: "unbounded", label: "Unbounded", note: "largo, moderno" },
    { id: "marker", label: "Permanent Marker", note: "scritto a pennarello, graffiti" },
  ],
  etichette: [
    { id: "bebas", label: "Bebas Neue", note: "attuale" },
    { id: "oswald", label: "Oswald", note: "condensato" },
    { id: "barlow", label: "Barlow Condensed", note: "pulito, sobrio" },
    { id: "saira", label: "Saira Extra Condensed", note: "sportivo" },
    { id: "teko", label: "Teko", note: "tecnico" },
    { id: "anton", label: "Anton", note: "più pesante" },
    { id: "space-grotesk", label: "Space Grotesk", note: "largo, moderno" },
  ],
  testo: [
    { id: "sistema", label: "Sistema", note: "quello del telefono, San Francisco su iPhone (attuale)" },
    { id: "inter", label: "Inter", note: "neutro, molto leggibile" },
    { id: "manrope", label: "Manrope", note: "morbido, moderno" },
    { id: "dm-sans", label: "DM Sans", note: "geometrico, pulito" },
    { id: "space-grotesk", label: "Space Grotesk", note: "tecnico, con carattere" },
    { id: "archivo", label: "Archivo", note: "grotesk, solido" },
  ],
};

export const FONT_KEYS: Record<FontRole, "font_titoli" | "font_etichette" | "font_testo"> = {
  titoli: "font_titoli",
  etichette: "font_etichette",
  testo: "font_testo",
};

const SYSTEM = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Il font del ruolo: quello scelto se è tra le scelte, altrimenti quello di oggi.
export function fontId(role: FontRole, value: string | null | undefined): string {
  const v = (value ?? "").trim();
  return FONT_CHOICES[role].some((c) => c.id === v) ? v : FONT_CHOICES[role][0].id;
}

// Le variabili CSS che il sito usa (--font-titoli, --font-etichette, --font-testo).
export function fontStyle(values: Partial<Record<FontRole, string | null | undefined>>): Record<string, string> {
  const css = (role: FontRole) => {
    const id = fontId(role, values[role]);
    return id === "sistema" ? SYSTEM : `var(--f-${id}), ${SYSTEM}`;
  };
  return { "--font-titoli": css("titoli"), "--font-etichette": css("etichette"), "--font-testo": css("testo") };
}
