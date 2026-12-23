"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { cleanEmail, recordSale } from "@/lib/mercato";
import { createQrCode, saveSettings } from "@/lib/qr";
import { deleteReview, setReviewApproved } from "@/lib/recensioni";

export async function addQr(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim().toLowerCase();
  const label = String(formData.get("label") ?? "");
  const ok = await createQrCode(await getDb(), code, label);
  revalidatePath("/test");
  redirect(ok ? "/test#qr" : "/test?errore=codice#qr");
}

// Una vendita aggiunta a mano (es. pagamenti arrivati prima di collegare il webhook di Stripe).
export async function addSale(formData: FormData) {
  const amount = Number(String(formData.get("amount") ?? "").replace(",", "."));
  const bags = Math.round(Number(formData.get("bags") ?? 1));
  const currency = formData.get("currency") === "chf" ? "chf" : "eur";
  const email = cleanEmail(String(formData.get("email") ?? ""));
  const codice = String(formData.get("codice") ?? "").trim().toUpperCase().slice(0, 20) || null;
  if (amount > 0 && amount < 100000 && bags >= 1 && bags <= 100) {
    await recordSale(await getDb(), { amount_cents: Math.round(amount * 100), currency, bags, email, codice, manuale: true });
  }
  revalidatePath("/test");
  redirect("/test#vendite");
}

// Recensioni (23 dic 2026, fede): approva o nascondi una recensione, eliminala, accendi o spegni "Mostra sul sito".
export async function reviewAction(formData: FormData) {
  const id = Number(formData.get("id"));
  const azione = String(formData.get("azione") ?? "");
  const db = await getDb();
  if (Number.isInteger(id) && id > 0) {
    if (azione === "approva") await setReviewApproved(db, id, true);
    else if (azione === "nascondi") await setReviewApproved(db, id, false);
    else if (azione === "elimina") await deleteReview(db, id);
  }
  revalidatePath("/test");
  revalidatePath("/");
  revalidatePath("/en");
  redirect("/test#recensioni");
}

export async function toggleReviewsOnSite(formData: FormData) {
  await saveSettings(await getDb(), { recensioni_sito: formData.get("mostra") === "1" ? "1" : "" });
  revalidatePath("/test");
  revalidatePath("/");
  revalidatePath("/en");
  redirect("/test#recensioni");
}
