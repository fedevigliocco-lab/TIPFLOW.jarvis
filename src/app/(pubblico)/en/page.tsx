import type { Metadata } from "next";
import { headers } from "next/headers";
import { Sito } from "@/components/Sito";
import { fontiDaIndirizzo } from "@/lib/anteprima";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tipflow · Activated carbon filters with ergonomic tip",
  description: "Coconut activated carbon filters with a built-in ergonomic tip. 6 mm × 39 mm. Order on WhatsApp.",
  alternates: { languages: { it: "/" } },
};

export default async function HomeEn({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const paese = typeof params.paese === "string" ? params.paese : undefined;
  return <Sito lang="en" zone={zoneFor(await headers(), paese)} fonti={fontiDaIndirizzo(params)} />;
}
