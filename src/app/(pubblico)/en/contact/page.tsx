import type { Metadata } from "next";
import { headers } from "next/headers";
import { Sito } from "@/components/Sito";
import { zoneFor } from "@/lib/valuta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Talk to us · Tipflow",
  description: "Chat 24/7, WhatsApp or email: get in touch with Tipflow.",
  alternates: { languages: { it: "/parla-con-noi" } },
};

export default async function TalkToUs() {
  return <Sito lang="en" zone={zoneFor(await headers())} pagina="parla" />;
}
