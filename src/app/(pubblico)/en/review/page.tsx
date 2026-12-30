import type { Metadata } from "next";
import { headers } from "next/headers";
import { Sito } from "@/components/Sito";
import { fontiDaIndirizzo } from "@/lib/anteprima";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Leave a review · Tipflow",
  description: "Tried TIPFLOW? Tell us how it went.",
  alternates: { languages: { it: "/recensione" } },
};

export default async function Review({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const paese = typeof params.paese === "string" ? params.paese : undefined;
  return <Sito lang="en" zone={zoneFor(await headers(), paese)} pagina="recensione" fonti={fontiDaIndirizzo(params)} />;
}
