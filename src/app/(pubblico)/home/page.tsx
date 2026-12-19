import type { Metadata } from "next";
import { headers } from "next/headers";
import { Sito } from "@/components/Sito";
import { fontiDaIndirizzo } from "@/lib/anteprima";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Home · Tipflow · Filtri a carbone attivo con bocchino ergonomico",
  description: "Filtri a carbone attivo di cocco con bocchino ergonomico integrato. 6 mm × 39 mm. Acquista online.",
  alternates: { languages: { en: "/en/home" } },
};

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const paese = typeof params.paese === "string" ? params.paese : undefined;
  return <Sito lang="it" zone={zoneFor(await headers(), paese)} fonti={fontiDaIndirizzo(params)} />;
}
