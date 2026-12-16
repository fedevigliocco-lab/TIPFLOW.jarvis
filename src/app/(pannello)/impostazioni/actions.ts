"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { saveSettings, SETTING_KEYS, type Settings } from "@/lib/qr";
import { resetTestData } from "@/lib/reset";

export async function savePage(formData: FormData) {
  const values: Partial<Settings> = {};
  for (const key of SETTING_KEYS) {
    const v = formData.get(key);
    if (typeof v === "string") values[key] = v.slice(0, 2000);
  }
  await saveSettings(await getDb(), values);
  revalidatePath("/impostazioni");
  revalidatePath("/tipflow");
  revalidatePath("/");
  revalidatePath("/en");
  revalidatePath("/parla-con-noi");
  revalidatePath("/en/contact");
  revalidatePath("/acquista");
  revalidatePath("/en/buy");
  redirect("/impostazioni?salvato=1");
}

// Azzera i dati del test solo se fede scrive AZZERA: prima ne salva una copia (scaricabile da qui).
export async function resetData(formData: FormData) {
  if (String(formData.get("conferma") ?? "").trim().toUpperCase() !== "AZZERA") {
    redirect("/impostazioni?azzera=manca#dati");
  }
  const rows = await resetTestData(await getDb());
  revalidatePath("/", "layout");
  redirect(`/impostazioni?azzerati=${rows}#dati`);
}
