import type { Metadata } from "next";
import { headers } from "next/headers";
import { Prova } from "@/components/Prova";
import { getDb } from "@/lib/db";
import { getSettings, isValidCode, linkTarget } from "@/lib/qr";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tipflow · L'hai provato. Ora sai.",
  description: "Filtri a carbone attivo con bocchino integrato. Prenota il lancio.",
  openGraph: {
    title: "Tipflow · Better tip. Better flow.",
    description: "Filtri a carbone attivo con bocchino integrato. Prenota il lancio.",
    images: ["/sito/filtro.jpg"],
  },
};

// Dove porta il QR stampato sui campioni: 18+, poi il voto (finisce in Jarvis > Test mercato), poi Sito, WhatsApp e Instagram.
export default async function Pubblica({ searchParams }: { searchParams: Promise<{ da?: string; lang?: string }> }) {
  const { da, lang } = await searchParams;
  const settings = await getSettings(await getDb());
  const h = await headers();
  const code = da && isValidCode(da) ? da : null;

  const english = lang === "en" || (lang !== "it" && !/^it\b/i.test(h.get("accept-language") ?? "it"));

  return (
    <Prova
      code={code}
      initialLang={english ? "en" : "it"}
      fromFriend={code === "amico"}
      hasWhatsapp={Boolean(linkTarget("whatsapp", settings))}
      hasInstagram={Boolean(linkTarget("instagram", settings))}
    />
  );
}
