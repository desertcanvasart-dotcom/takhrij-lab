import { sql } from "./db";
import { supportPaths, getHadiths, criticRecords } from "./queries";
import {
  attributed,
  byline,
  cite,
  identity,
  methodGroups,
  subject,
  type Statement,
} from "./criticMethods";
import type { Path } from "./corroboration";
import {
  detect,
  join,
  routeEvents,
  normalize,
  type Cluster,
  type Occurrence,
} from "./patterns";

export async function loadPatterns() {
  const studies = (await getHadiths()).map((h) => ({
    id: Number(h.id),
    title: String(h.title),
  }));
  const clusters =
    (await sql`select id,hadith_id as hadith,label from clusters order by id`) as unknown as Cluster[];
  const paths: Path[] = [];
  for (let after = 0; ;) {
    const page = (await supportPaths(after, null)) as unknown as Path[];
    paths.push(...page);
    if (page.length < 200) break;
    after = page.at(-1)!.id;
  }
  const { events, ...coverage } = routeEvents(paths);
  const statements = ((await criticRecords()) as unknown as Statement[]).filter(
    (r) => r.hadith != null && attributed(r),
  );
  for (const group of methodGroups(statements)) {
    for (const { row: r, words } of group.hits) {
      events.push({
        family: "critic",
        key: JSON.stringify([identity(r), group.title]),
        label: join(byline(r), group.title),
        ref: {
          id: "c" + r.id,
          hadith: r.hadith!,
          cluster: r.cluster,
          title: join(subject(r), ...words),
          body: r.body,
          source: cite(r),
          href:
            "/critics?critic=" +
            encodeURIComponent(identity(r)) +
            "&hadith=" +
            r.hadith,
        },
      });
    }
  }
  for (const q of await sql`select q.*,c.hadith_id from qarain q join clusters c on c.id=q.cluster_id order by q.id`) {
    if (!q.kind || q.kind === "أخرى") continue;
    events.push({
      family: "clue",
      key: q.kind,
      label: q.kind,
      ref: {
        id: "q" + q.id,
        hadith: q.hadith_id,
        cluster: q.cluster_id,
        title: join(q.kind, q.favors),
        body: q.description,
        source: join("قرينة " + q.id, q.source || "العزو ناقص"),
        href: "/madar/" + q.cluster_id + "#qarain",
      },
    });
  }
  // Latest recorded decision per author and subject. Only compare like target kinds.
  for (const j of await sql`select distinct on (j.target_type,j.target_id,j.by_whom) j.*,coalesce(r.hadith_id,c.hadith_id,h.id) as hadith,coalesce(r.cluster_id,c.id) as cluster,r.slug
 from judgments j
 left join routes r on j.target_type='طريق' and r.id=j.target_id
 left join clusters c on j.target_type='مخرج' and c.id=j.target_id
 left join hadiths h on j.target_type='حديث' and h.id=j.target_id
 where j.target_type in ('طريق','مخرج','حديث')
 order by j.target_type,j.target_id,j.by_whom,j.created_at desc nulls last,j.id desc`) {
    const value = j.verdict_text?.trim() || j.rajih?.trim();
    if (!j.hadith || !value || !normalize(value)) continue;
    events.push({
      family: "judgment",
      key: j.target_type + "/" + normalize(value),
      label: join(j.target_type, value),
      ref: {
        id: "j" + j.id,
        hadith: j.hadith,
        cluster: j.cluster,
        title: join(j.target_type, j.slug || j.target_id, j.status),
        body: join(value, j.reasoning),
        source: join("حكم " + j.id, j.by_whom),
        href: j.cluster
          ? "/madar/" + j.cluster + "#decisions"
          : "/hadith/" + j.hadith,
      },
    });
  }
  const results = detect(events);
  // Send each evidence record once, even when it supports several patterns.
  const refs: Occurrence["ref"][] = [];
  const ids = new Map<Occurrence["ref"], number>();
  const patterns = results.map((p) => ({
    ...p,
    refs: p.refs.map((r) => {
      if (!ids.has(r)) {
        ids.set(r, refs.length);
        refs.push(r);
      }
      return ids.get(r)!;
    }),
  }));
  return {
    studies,
    clusters,
    coverage: {
      ...coverage,
      routes: paths.length,
      statements: statements.length,
    },
    patterns,
    refs,
  };
}
