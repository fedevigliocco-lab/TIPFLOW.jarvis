import type { Metadata } from "next";
import { headers } from "next/headers";
import { Sito } from "@/components/Sito";
import { fontiDaIndirizzo } from "@/lib/anteprima";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Talk to us · Tipflow",
  description: "Chat 24/7, WhatsApp or email: get in touch with Tipflow.",
  alternates: { languages: { it: "/parla-con-noi" } },
};

export default async function TalkToUs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const paese = typeof params.paese === "string" ? params.paese : undefined;
  return <Sito lang="en" zone={zoneFor(await headers(), paese)} pagina="parla" fonti={fontiDaIndirizzo(params)} />;
}
