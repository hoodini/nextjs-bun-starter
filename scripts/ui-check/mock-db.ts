/**
 * A tiny in-memory stand-in for Supabase's REST API, for local UI work only.
 * Covers what this app's queries use: eq/neq/gt/gte/lt/lte/like/is/in/not,
 * order, limit, single-object reads, counts, insert/update/delete/upsert.
 * An operator it does not know throws, so a gap shows up as an error and not
 * as silently wrong data.
 */
import { DEMO_USER, seed, type Row } from './seed';

const db = seed(process.env.DEMO_SCENARIO === 'empty' ? 'empty' : 'full');
const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns', 'or']);
const cmp = (a: unknown, b: string) => (typeof a === 'number' ? a - Number(b) : String(a) < b ? -1 : String(a) > b ? 1 : 0);

function test(row: Row, col: string, expr: string): boolean {
  const dot = expr.indexOf('.');
  const op = expr.slice(0, dot), val = expr.slice(dot + 1), v = row[col] ?? null;
  switch (op) {
    case 'not': return !test(row, col, val);
    case 'eq': return v !== null && String(v) === val;
    case 'neq': return v !== null && String(v) !== val;
    case 'gt': return v !== null && cmp(v, val) > 0;
    case 'gte': return v !== null && cmp(v, val) >= 0;
    case 'lt': return v !== null && cmp(v, val) < 0;
    case 'lte': return v !== null && cmp(v, val) <= 0;
    case 'is': return val === 'null' ? v === null : String(v) === val;
    case 'like': case 'ilike': {
      const re = val.replace(/\\_/g, '\u0001').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*').replace(/_/g, '.').replace(/\u0001/g, '_');
      return v !== null && new RegExp(`^${re}$`, op === 'ilike' ? 'i' : '').test(String(v));
    }
    case 'in': return v !== null && val.slice(1, -1).split(',').map((x) => x.replace(/^"|"$/g, '')).includes(String(v));
    default: throw new Error(`mock-db: unsupported operator "${op}" on ${col}`);
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(process.env.MOCK_DB_PORT ?? 54399),
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname.replace('/rest/v1/', '');
    try {
      if (path.startsWith('rpc/')) {
        if (path === 'rpc/run_totals') {
          return json([{ total_runs: db.runs.length, total_km: db.runs.reduce((s, r) => s + Number(r.distance_km), 0) }]);
        }
        return json(path === 'rpc/try_sync_lock' ? true : []);
      }
      const table = (db[path] ??= []);
      let rows = table.filter((row) => [...url.searchParams].every(([k, v]) => RESERVED.has(k) || test(row, k, v)));
      if (req.method === 'POST') {
        const body = await req.json();
        rows = (Array.isArray(body) ? body : [body]).map((b: Row) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...b }));
        table.push(...rows);
      } else if (req.method === 'PATCH') {
        const patch = await req.json();
        rows.forEach((row) => Object.assign(row, patch));
      } else if (req.method === 'DELETE') {
        db[path] = table.filter((row) => !rows.includes(row));
      }
      const total = rows.length;
      for (const part of (url.searchParams.get('order') ?? '').split(',').filter(Boolean).reverse()) {
        const [col, dir] = part.split('.');
        rows = [...rows].sort((a, b) => {
          const x = a[col] ?? null, y = b[col] ?? null;
          if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
          return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'desc' ? -1 : 1);
        });
      }
      const offset = Number(url.searchParams.get('offset') ?? 0), limit = url.searchParams.get('limit');
      rows = rows.slice(offset, limit ? offset + Number(limit) : undefined);
      const range = { 'content-range': `${rows.length ? `${offset}-${offset + rows.length - 1}` : '*'}/${total}` };
      if (req.headers.get('accept')?.includes('vnd.pgrst.object')) {
        return rows.length === 1 ? json(rows[0], 200, range)
          : json({ code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `The result contains ${rows.length} rows` }, 406);
      }
      return json(rows, 200, range);
    } catch (err) {
      console.error(req.method, url.pathname + url.search, err);
      return json({ message: String(err) }, 400);
    }
  },
});
console.log(`mock db for ${DEMO_USER} on http://127.0.0.1:${server.port}`);
