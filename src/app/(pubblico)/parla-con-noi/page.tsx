import type { Metadata } from "next";
import { headers } from "next/headers";
import { Sito } from "@/components/Sito";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Parla con noi · Tipflow",
  description: "Chat 24/7, WhatsApp o email: scrivi a Tipflow.",
  alternates: { languages: { en: "/en/contact" } },
};

export default async function ParlaConNoi() {
  return <Sito lang="it" zone={zoneFor(await headers())} pagina="parla" />;
}
