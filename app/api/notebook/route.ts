import { createHash, randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import { readBook, type Entry } from "@/components/ilal/research";

let setup: Promise<void> | undefined;
function prepare() {
  return (setup ??= sql
    .begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(29109981)`;
      await tx`CREATE TABLE IF NOT EXISTS takhrij.research_owners (
 digest text PRIMARY KEY)`;
      await tx`CREATE TABLE IF NOT EXISTS takhrij.research_books (
 owner_digest text REFERENCES takhrij.research_owners(digest),
 cluster_id integer REFERENCES takhrij.clusters(id),
 revision integer NOT NULL, entries jsonb NOT NULL,
 PRIMARY KEY(owner_digest,cluster_id))`;
      await tx`ALTER TABLE takhrij.research_owners ENABLE ROW LEVEL SECURITY`;
      await tx`ALTER TABLE takhrij.research_books ENABLE ROW LEVEL SECURITY`;
      await tx`REVOKE ALL ON takhrij.research_owners,takhrij.research_books FROM PUBLIC`;
    })
    .catch((err) => {
      setup = undefined;
      throw err;
    }));
}
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET() {
  try {
    await prepare();
    return reply({ ready: true });
  } catch {
    return reply({ ready: false }, 503);
  }
}
export async function POST(request: Request) {
  if (
    request.headers.get("content-type") !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({}, 403);
  const create = request.headers.get("x-notebook-action") === "create";
  const code = create
    ? randomBytes(32).toString("hex")
    : request.headers.get("x-notebook-key") || "";
  if (!/^[a-f0-9]{64}$/.test(code)) return reply({}, 401);
  const digest = createHash("sha256").update(code).digest("hex");
  let id: number,
    revision: number | undefined,
    entries: Entry[] = [];
  try {
    if (Number(request.headers.get("content-length")) > 4194304)
      return reply({}, 413);
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 4194304) return reply({}, 413);
    const data = JSON.parse(raw);
    id = data.id;
    revision = data.revision;
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647)
      return reply({}, 400);
    if (revision !== undefined) {
      if (
        create ||
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        revision >= 2147483647
      )
        return reply({}, 400);
      const key = "takhrij:madar:" + id;
      entries = readBook(JSON.stringify({ key, entries: data.entries }), key);
    }
  } catch {
    return reply({}, 400);
  }
  try {
    await prepare();
    if (!(await sql`SELECT 1 FROM takhrij.clusters WHERE id=${id}`).length)
      return reply({}, 404);
    if (create) {
      await sql`INSERT INTO takhrij.research_owners(digest) VALUES(${digest})`;
      return reply({ code });
    }
    if (
      !(await sql`SELECT 1 FROM takhrij.research_owners WHERE digest=${digest}`)
        .length
    )
      return reply({}, 401);
    // Revision zero represents an absent row. Stale writes receive the latest snapshot.
    if (revision !== undefined) {
      if (revision > 0) {
        const [prior] =
          await sql`SELECT revision,entries FROM takhrij.research_books WHERE owner_digest=${digest} AND cluster_id=${id}`;
        if (prior?.revision !== revision)
          return reply(prior ?? { revision: 0, entries: [] }, 409);
        const key = "takhrij:madar:" + id;
        const previous = readBook(
          JSON.stringify({ key, entries: prior.entries }),
          key,
        );
        const incoming = new Set(entries.map((e) => JSON.stringify(e)));
        if (
          previous.some((e) => e.revision && !incoming.has(JSON.stringify(e)))
        )
          return reply({ error: "immutable_history" }, 422);
      }
      const json = JSON.stringify(entries);
      const saved =
        revision === 0
          ? await sql`INSERT INTO takhrij.research_books(owner_digest,cluster_id,revision,entries)
 VALUES(${digest},${id},1,${json}::text::jsonb) ON CONFLICT DO NOTHING RETURNING revision`
          : await sql`UPDATE takhrij.research_books SET revision=revision+1,entries=${json}::text::jsonb
 WHERE owner_digest=${digest} AND cluster_id=${id} AND revision=${revision} RETURNING revision`;
      if (saved.length) return reply({ revision: saved[0].revision, entries });
    }
    const [current] =
      await sql`SELECT revision,entries FROM takhrij.research_books WHERE owner_digest=${digest} AND cluster_id=${id}`;
    return reply(
      current ?? { revision: 0, entries: [] },
      revision === undefined ? 200 : 409,
    );
  } catch {
    return reply({}, 503);
  }
}
