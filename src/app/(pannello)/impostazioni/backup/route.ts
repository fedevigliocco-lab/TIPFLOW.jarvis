import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { exportTestData, getBackup } from "@/lib/reset";

export const dynamic = "force-dynamic";

// Scarica i dati del test come file JSON: quelli di adesso, oppure (?copia=N) una copia salvata prima di un azzeramento.
// Protetto dalla password di Jarvis come tutto il pannello.
export async function GET(request: NextRequest) {
  const db = await getDb();
  const id = Number(request.nextUrl.searchParams.get("copia"));
  const data = Number.isInteger(id) && id > 0 ? await getBackup(db, id) : await exportTestData(db);
  if (!data) return new NextResponse("Copia non trovata", { status: 404 });
  const day = new Date().toISOString().slice(0, 10);
  const name = id > 0 ? `tipflow-test-copia-${id}.json` : `tipflow-test-${day}.json`;
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "no-store",
    },
  });
}
