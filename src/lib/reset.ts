import type { Db } from "./db";

// I dati del test di mercato: scansioni e tocchi, voti, lista d'attesa, condivisioni.
// Impostazioni, QR, clienti, ordini e magazzino non si toccano mai.
export const TEST_TABLES = ["visits", "feedback", "waitlist", "shares"] as const;
export type TestTable = (typeof TEST_TABLES)[number];
export type TestData = { exported_at: string } & Record<TestTable, Record<string, unknown>[]>;

export async function exportTestData(db: Db): Promise<TestData> {
  const data = { exported_at: new Date().toISOString() } as TestData;
  for (const table of TEST_TABLES) data[table] = await db.query(`select * from ${table} order by id`);
  return data;
}

export async function countTestData(db: Db): Promise<Record<TestTable, number>> {
  const counts = {} as Record<TestTable, number>;
  for (const table of TEST_TABLES) {
    const [r] = await db.query<{ n: unknown }>(`select count(*) as n from ${table}`);
    counts[table] = Number(r?.n ?? 0);
  }
  return counts;
}

// Un'unica istruzione: la copia in data_backups e la cancellazione vedono esattamente le stesse righe,
// e se qualcosa va storto non succede niente (tutto o niente).
export async function resetTestData(db: Db): Promise<number> {
  const copy = TEST_TABLES.map((t) => `'${t}', (select coalesce(jsonb_agg(x order by x.id), '[]'::jsonb) from ${t} x)`).join(", ");
  const deletes = TEST_TABLES.map((t) => `d_${t} as (delete from ${t} returning 1)`).join(", ");
  const total = TEST_TABLES.map((t) => `(select count(*) from d_${t})`).join(" + ");
  const [r] = await db.query<{ n: unknown }>(
    `with b as (
       insert into data_backups (data)
       values (jsonb_build_object('exported_at', now(), ${copy}))
       returning id
     ), ${deletes}
     select (${total}) as n from b`,
  );
  return Number(r?.n ?? 0);
}

export async function lastBackup(db: Db): Promise<{ id: number; created_at: string } | null> {
  const [r] = await db.query<{ id: unknown; created_at: string }>("select id, created_at from data_backups order by id desc limit 1");
  return r ? { id: Number(r.id), created_at: r.created_at } : null;
}

export async function getBackup(db: Db, id: number): Promise<unknown | null> {
  const [r] = await db.query<{ data: unknown }>("select data from data_backups where id = $1", [id]);
  return r?.data ?? null;
}
