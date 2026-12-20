import type { Metadata } from "next";
import { headers } from "next/headers";
import { MarchioJsonLd } from "@/components/MarchioJsonLd";
import { Sito } from "@/components/Sito";
import { fontiDaIndirizzo } from "@/lib/anteprima";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tipflow · Filtri a carbone attivo con bocchino ergonomico",
  description: "Tipflow, 100 filtri a carbone attivo: acquista con Stripe.",
  alternates: { languages: { en: "/en" } },
};

export default async function Acquista({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const paese = typeof params.paese === "string" ? params.paese : undefined;
  return (
    <>
      <MarchioJsonLd />
      <Sito lang="it" zone={zoneFor(await headers(), paese)} pagina="acquista" fonti={fontiDaIndirizzo(params)} />
    </>
  );
}
