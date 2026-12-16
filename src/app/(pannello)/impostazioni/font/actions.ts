"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { FONT_KEYS, fontId, type FontRole } from "@/lib/fonts";
import { saveSettings } from "@/lib/qr";

export async function saveFonts(formData: FormData) {
  const values: Partial<Record<(typeof FONT_KEYS)[FontRole], string>> = {};
  for (const role of ["titoli", "etichette", "testo"] as const) {
    values[FONT_KEYS[role]] = fontId(role, String(formData.get(role) ?? ""));
  }
  await saveSettings(await getDb(), values);
  for (const p of ["/", "/en", "/parla-con-noi", "/en/contact", "/acquista", "/en/buy", "/impostazioni/font"]) revalidatePath(p);
  redirect("/impostazioni/font?salvato=1");
}
