/**
 * Malá databáze v paměti se stejným řetězením jako supabase-js.
 * Filtry se opravdu vyhodnocují a `email_log` drží unikátní (parent_id, step),
 * takže testy hlídají i dotazy, ne jen logiku nad nimi.
 */
type Row = Record<string, unknown>;

const get = (row: Row, path: string): unknown =>
  path.split(".").reduce<unknown>((v, k) => (v as Row | undefined)?.[k], row);

export interface FakeDb {
  tables: Record<string, Row[]>;
  consents: Set<string>;
  /** Zápisy a volání, která něco mění. */
  writes: Array<{ table: string; op: "insert" | "update"; row: Row }>;
  reads: string[];
  client: { from: (t: string) => unknown; rpc: (n: string, a: Row) => Promise<unknown> };
}

export function fakeDb(tables: Record<string, Row[]>, consents: string[]): FakeDb {
  const db: FakeDb = {
    tables,
    consents: new Set(consents),
    writes: [],
    reads: [],
    client: {
      from: (table) => query(table),
      rpc: async (_name, args) => {
        db.reads.push("rpc");
        return { data: db.consents.has(String(args.p_parent)), error: null };
      },
    },
  };

  function query(table: string) {
    const filters: Array<(r: Row) => boolean> = [];
    let op: "select" | "insert" | "update" = "select";
    let payload: Row = {};
    let single = false;
    const add = (f: (r: Row) => boolean) => {
      filters.push(f);
      return chain;
    };
    const run = () => {
      const rows = (db.tables[table] ??= []);
      if (op === "insert") {
        const dup =
          table === "email_log" &&
          rows.some((r) => r.parent_id === payload.parent_id && r.step === payload.step);
        if (dup) return { data: null, error: { code: "23505", message: "duplicate" } };
        rows.push({ ...payload });
        db.writes.push({ table, op, row: payload });
        return { data: null, error: null };
      }
      const hit = rows.filter((r) => filters.every((f) => f(r)));
      if (op === "update") {
        hit.forEach((r) => Object.assign(r, payload));
        db.writes.push({ table, op, row: payload });
        return { data: null, error: null };
      }
      db.reads.push(table);
      return { data: single ? (hit[0] ?? null) : hit, error: null };
    };
    const chain = {
      select: () => chain,
      insert: (row: Row) => ((op = "insert"), (payload = row), chain),
      update: (row: Row) => ((op = "update"), (payload = row), chain),
      eq: (k: string, v: unknown) => add((r) => get(r, k) === v),
      in: (k: string, v: unknown[]) => add((r) => v.includes(get(r, k))),
      is: (k: string, v: unknown) => add((r) => (get(r, k) ?? null) === v),
      not: (k: string, _op: string, v: unknown) => add((r) => (get(r, k) ?? null) !== v),
      gte: (k: string, v: string) => add((r) => String(get(r, k)) >= v),
      lte: (k: string, v: string) => add((r) => String(get(r, k)) <= v),
      order: () => chain,
      limit: () => chain,
      maybeSingle: () => ((single = true), chain),
      then: (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) =>
        Promise.resolve().then(run).then(ok, no),
    };
    return chain;
  }
  return db;
}
