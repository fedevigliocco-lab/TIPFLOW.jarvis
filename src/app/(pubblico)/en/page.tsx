import type { Metadata } from "next";
import { headers } from "next/headers";
import { MarchioJsonLd } from "@/components/MarchioJsonLd";
import { Sito } from "@/components/Sito";
import { fontiDaIndirizzo } from "@/lib/anteprima";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tipflow · Activated carbon filters with ergonomic tip",
  description: "Tipflow, 100 activated carbon filters: buy with Stripe.",
  alternates: { languages: { it: "/" } },
};

export default async function Buy({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const paese = typeof params.paese === "string" ? params.paese : undefined;
  return (
    <>
      <MarchioJsonLd />
      <Sito lang="en" zone={zoneFor(await headers(), paese)} pagina="acquista" fonti={fontiDaIndirizzo(params)} />
    </>
  );
}
