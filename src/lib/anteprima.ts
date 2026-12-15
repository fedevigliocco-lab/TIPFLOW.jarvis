import type { FontRole } from "./fonts";

// I font da provare passati nell'indirizzo (?font_titoli=bebas...), usati dall'anteprima dal vivo di Jarvis.
// Non salvano niente: valgono solo per quella pagina aperta.
export function fontiDaIndirizzo(params: Record<string, string | string[] | undefined>): Partial<Record<FontRole, string>> {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const out: Partial<Record<FontRole, string>> = {};
  for (const role of ["titoli", "etichette", "testo"] as const) {
    const v = one(params[`font_${role}`]);
    if (v) out[role] = v;
  }
  return out;
}
