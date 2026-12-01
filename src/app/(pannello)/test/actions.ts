"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { createQrCode } from "@/lib/qr";

export async function addQr(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim().toLowerCase();
  const label = String(formData.get("label") ?? "");
  const ok = await createQrCode(await getDb(), code, label);
  revalidatePath("/test");
  redirect(ok ? "/test#qr" : "/test?errore=codice#qr");
}
