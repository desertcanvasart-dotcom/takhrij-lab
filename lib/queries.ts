import { sql } from "./db";

export type Link = {
  route_id: number; location_id: number | null; position: number;
  narrator_id: number; slug: string; display_name: string;
  mention_text: string | null; phrase_from_above: string | null;
};

export async function getLibraryCounts() {
  const [c] = await sql`select (select count(*) from corpus_books)::int as books, (select count(*) from rijal_narrators)::int as narrators`.catch(() => [{ books: 0, narrators: 0 }]);
  return c as { books: number; narrators: number };
}

export async function getHadiths() {
  return sql`
    select h.id, h.title,
      (select count(*) from routes r where r.hadith_id = h.id)::int as routes,
      (select count(*) from clusters c where c.hadith_id = h.id)::int as madars,
      (select count(distinct r.id) from routes r join route_sources rs on rs.route_id = r.id
         join witnesses w on w.location_id = rs.location_id where r.hadith_id = h.id)::int as with_text,
      (select jsonb_build_object('matn', w.matn_text, 'work', wk.title, 'no', lo.hadith_no, 'author', wk.author, 'chosen', lo.id = h.leading_matn_location)
         from routes r join route_sources rs on rs.route_id = r.id join locations lo on lo.id = rs.location_id
         join works wk on wk.id = lo.work_id join witnesses w on w.location_id = lo.id
         where r.hadith_id = h.id and coalesce(w.matn_text, '') <> '' and (r.status = 'مرفوع' or lo.id = h.leading_matn_location)
         order by (lo.id = h.leading_matn_location) desc, coalesce((to_jsonb(wk)->>'sort_group')::int, 2), wk.author_death nulls last, lo.id limit 1) as lead,
      (select count(*) from critic_statements cs where (cs.target_type = 'مخرج' and cs.target_id in (select id from clusters where hadith_id = h.id)))::int as critics
    from hadiths h order by h.id`;
}

export async function getHadith(id: number) {
  const [h] = await sql`select h.*, (select jsonb_build_object('matn', w.matn_text, 'work', wk.title, 'no', lo.hadith_no, 'author', wk.author, 'chosen', lo.id = h.leading_matn_location)
         from routes r join route_sources rs on rs.route_id = r.id join locations lo on lo.id = rs.location_id
         join works wk on wk.id = lo.work_id join witnesses w on w.location_id = lo.id
         where r.hadith_id = h.id and coalesce(w.matn_text, '') <> '' and (r.status = 'مرفوع' or lo.id = h.leading_matn_location)
         order by (lo.id = h.leading_matn_location) desc, coalesce((to_jsonb(wk)->>'sort_group')::int, 2), wk.author_death nulls last, lo.id limit 1) as lead from hadiths h where h.id = ${id}`;
  if (!h) return null;
  const madars = await sql`
    select c.id, c.slug, c.label, n.display_name as sahabi, (to_jsonb(c)->>'parent_id')::int as parent_id,
      (select count(*) from routes r where r.cluster_id = c.id)::int as routes,
      (select count(distinct r.id) from routes r join route_sources rs on rs.route_id = r.id
         join witnesses w on w.location_id = rs.location_id where r.cluster_id = c.id)::int as with_text,
      (select verdict_text from judgments j where j.target_type = 'مخرج' and j.target_id = c.id
         order by j.created_at desc limit 1) as verdict
    from clusters c left join narrators n on n.id = c.sahabi_id
    where c.hadith_id = ${id} order by routes desc`;
  return { hadith: h, madars };
}

/** كل ما يلزم صفحة المدار */
export async function getMadar(cid: number) {
  const [[cluster], tree] = await Promise.all([sql`select c.*, (to_jsonb(c)->>'parent_id')::int as parent_id, (to_jsonb(c)->>'madar_narrator_id')::int as madar_narrator_id,
    h.title as hadith_title, h.leading_matn_location from clusters c join hadiths h on h.id = c.hadith_id where c.id = ${cid}`,
    // المدار وما تحته من مدارات فرعية (parent_id يُقرأ عبر to_jsonb فلا يفشل الاستعلام قبل ترحيل 009)
    sql`select id, label, slug, (to_jsonb(c)->>'parent_id')::int as parent_id,
      (select count(*) from routes r where r.cluster_id = c.id)::int as routes from clusters c
      where c.hadith_id = (select hadith_id from clusters where id = ${cid})`]);
  if (!cluster) return null;
  const ids = [cid];
  for (let k = 0; k < ids.length; k++) for (const c of tree) if (c.parent_id === ids[k] && !ids.includes(c.id)) ids.push(c.id);
  const children = tree.filter((c) => c.parent_id === cid);
  const parent = cluster.parent_id ? tree.find((c) => c.id === cluster.parent_id) ?? null : null;

  const pRoutes = sql`
    select r.id, r.slug, r.status, r.kind, r.sahabi_as_named, r.wording, r.note, r.cluster_id,
      to_jsonb(r)->>'usable' as usable, to_jsonb(r)->>'usable_reason' as usable_reason,
      (select verdict_text from judgments j where j.target_type = 'طريق' and j.target_id = r.id order by created_at desc limit 1) as verdict
    from routes r where r.cluster_id = any(${ids}) order by r.slug`;

  const pLinks = (sql`
    select l.route_id, l.location_id, l.position, l.narrator_id, n.slug, n.display_name, l.mention_text, l.phrase_from_above
    from route_links l join narrators n on n.id = l.narrator_id
    where l.route_id in (select id from routes where cluster_id = any(${ids})) order by l.route_id, l.location_id nulls first, l.position`) as unknown as Promise<Link[]>;

  const pSources = sql`
    select rs.route_id, lo.id as location_id, lo.cited_as, lo.volume, lo.page, lo.hadith_no, lo.image_ref,
      w.title as work, w.author, w.author_death, coalesce((to_jsonb(w)->>'sort_group')::int, 2) as sort_group,
      e.label as edition, e.editor, e.publisher, e.year,
      rs.via_text, vw.title as via_work, vw.author_death as via_death,
      exists(select 1 from location_links ll where ll.a = lo.id) as superseded,
      (select string_agg(o.cited_as, '، ') from location_links ll join locations o on o.id = ll.a where ll.b = lo.id) as khalid_ref,
      (select json_agg(json_build_object('id', wi.id, 'raw', wi.raw_text, 'matn', wi.matn_text,
               'omitted', to_jsonb(wi)->>'matn_omitted') order by wi.id)
         from witnesses wi where wi.location_id = lo.id) as transcriptions,
      (select json_build_object('raw', wi.raw_text, 'isnad', wi.isnad_text, 'matn', wi.matn_text)
         from witnesses wi where wi.location_id = lo.id order by wi.id limit 1) as witness
    from route_sources rs join locations lo on lo.id = rs.location_id join works w on w.id = lo.work_id
    left join editions e on e.id = lo.edition_id left join works vw on vw.id = rs.via_work_id
    where rs.route_id in (select id from routes where cluster_id = any(${ids}))
    order by rs.route_id, coalesce((to_jsonb(w)->>'sort_group')::int, 2), coalesce(vw.author_death, w.author_death) nulls last, w.author_death nulls last, (lo.edition_id is null), lo.id`;

  const pVariants = sql`
    select v.id, v.place, v.description,
      coalesce(json_agg(json_build_object('route', r.slug, 'presence', vr.presence, 'value', vr.value) order by r.slug)
               filter (where r.id is not null), '[]') as readings
    from variant_points v left join variant_readings vr on vr.variant_point_id = v.id left join routes r on r.id = vr.route_id
    where v.cluster_id = any(${ids}) group by v.id order by v.id`;

  const pQarain = sql`select * from qarain where cluster_id = any(${ids}) order by id`;
  const pIdentifications = sql`
    select i.id,i.route_link_id,i.candidate_id,l.route_id, r.slug as route, l.mention_text, n.display_name as candidate, i.evidence_kind, i.evidence, i.strength, i.status
    from identifications i join route_links l on l.id = i.route_link_id join routes r on r.id = l.route_id
    left join narrators n on n.id = i.candidate_id where r.cluster_id = any(${ids}) order by i.id`;
  const [routes, links, sources, variants, qarain, identifications] = await Promise.all([pRoutes, pLinks, pSources, pVariants, pQarain, pIdentifications]);
  const routeIds = routes.map((r) => r.id as number);
  const locIds = sources.map((s) => s.location_id as number);
  const narratorIds = [...new Set(links.map((l) => l.narrator_id))];
  const p_critics = sql`
    select distinct on (c.id) c.id, c.critic, c.text_verbatim, c.via, c.reason, c.target_type, c.target_id, c.scope_teacher_id, c.explained, c.verdict_kind,
      w.title as work, w.author, lo.volume, lo.page, lo.hadith_no, lo.image_ref,
      case when c.target_type = 'طريق' then (select slug from routes where id = c.target_id)
           when c.target_type = 'راو' then (select display_name from narrators where id = c.target_id) end as target_label
    from critic_statements c left join locations lo on lo.id = c.location_id left join works w on w.id = lo.work_id
    where c.location_id is not null and (
      (c.target_type = 'مخرج' and c.target_id = any(${ids}))
      or (c.target_type = 'طريق' and c.target_id = any(${routeIds}))
      or (c.target_type in ('لفظة','راو','حديث') and c.location_id = any(${locIds})))
    order by c.id`;

  const p_issues = sql`
    select distinct ei.id, ei.location_id, ei.kind, ei.evidence, w.title as work, w.author
    from edition_issues ei join locations lo on lo.id = ei.location_id join works w on w.id = lo.work_id
    where ei.location_id = any(${locIds}) order by ei.id`;

  const p_sharedCritics = sql`select c.id,c.is_researcher,c.critic,c.text_verbatim,c.via,c.reason,c.target_id,c.scope_teacher_id,c.verdict_kind,c.explained,
    w.title as work,lo.volume,lo.page,lo.hadith_no from critic_statements c
    left join locations lo on lo.id=c.location_id left join works w on w.id=lo.work_id
    where c.target_type='راو' and c.target_id=any(${narratorIds}) order by c.id`;
  const p_pairs = sql`
    select p.student_id, p.teacher_id, s.display_name as student, t.display_name as teacher, p.hearing, p.meeting, p.contemporary, p.partial_hearing, p.relation, p.evidence, p.source
    from pair_facts p join narrators s on s.id = p.student_id join narrators t on t.id = p.teacher_id
    where p.student_id = any(${narratorIds}) and p.teacher_id = any(${narratorIds})`;
  // Include historical records for the current study and its route subtree only.
  const p_judgments = sql`select j.* from judgments j where
    (j.target_type = 'مخرج' and j.target_id = any(${ids}))
    or (j.target_type = 'حديث' and j.target_id = ${cluster.hadith_id})
    or (j.target_type = 'طريق' and j.target_id = any(${routeIds}))
    or (j.target_type = 'لفظة' and exists (select 1 from variant_points v
      where v.id = j.target_id and v.hadith_id = ${cluster.hadith_id} and (v.cluster_id is null or v.cluster_id = any(${ids}))))
    or (j.target_type = 'صلة' and exists (select 1 from pair_facts f
      join route_links a on a.narrator_id = f.student_id
      join route_links b on b.route_id = a.route_id and b.position = a.position+1 and b.narrator_id = f.teacher_id
      where f.id = j.target_id and a.route_id = any(${routeIds}) and a.location_id is null and b.location_id is null))
    order by j.created_at desc nulls last, j.id desc`;

  const p_ikhtilatStudents = sql`select narrator_id, student_id, timing, source, heard_year, heard_place, disputed from ikhtilat_students
    where narrator_id = any(${narratorIds})`;
  const p_profiles = sql`select n.id, n.birth_from, n.birth_to, n.death_from, n.death_to, n.birth_source, n.death_source,
    array(select distinct a.form from narrator_names a where a.narrator_id=n.id) as aliases,
    (select json_agg(json_build_object('place',p.place,'kind',p.kind,'period',p.period,'source',p.source))
      from narrator_places p where p.narrator_id=n.id) as places
    from narrators n where n.id = any(${narratorIds})`;
  const [critics, issues, sharedCritics, pairs, judgments, ikhtilatStudents, profiles] =
    await Promise.all([p_critics, p_issues, p_sharedCritics, p_pairs, p_judgments, p_ikhtilatStudents, p_profiles]);
  const judgment = judgments.find(j => j.target_type === "مخرج" && j.target_id === cid);
  return { sharedCritics, profiles, cluster, parent, children, routes, links, sources, variants, critics, qarain, issues, pairs, identifications, judgment, judgments, ikhtilatStudents };
}

/** المدار: أعمق راوٍ مشترك بين أكثر الطرق (دون الصحابي) */
export function computeMadar(links: Link[], routeIds: number[]) {
  const unified = links.filter((l) => l.location_id === null);
  const byRoute = new Map<number, Link[]>();
  for (const l of unified) byRoute.set(l.route_id, [...(byRoute.get(l.route_id) || []), l]);
  const count = new Map<number, { n: number; depth: number; name: string }>();
  for (const id of routeIds) {
    const chain = (byRoute.get(id) || []).sort((a, b) => a.position - b.position);
    const seen = new Set<number>();
    chain.slice(0, -1).forEach((l, i) => {
      if (seen.has(l.narrator_id)) return; seen.add(l.narrator_id);
      const depth = i / Math.max(chain.length - 1, 1);
      const c = count.get(l.narrator_id) || { n: 0, depth: 0, name: l.display_name };
      count.set(l.narrator_id, { n: c.n + 1, depth: Math.max(c.depth, depth), name: l.display_name });
    });
  }
  let best: { id: number; n: number; depth: number; name: string } | null = null;
  for (const [id, c] of count) {
    if (!best || c.n > best.n || (c.n === best.n && c.depth > best.depth)) best = { id, ...c };
  }
  return { madar: best, byRoute };
}

export async function getNarrator(id: number) {
  const [n] = await sql`select * from narrators where id = ${id}`;
  if (!n) return null;
  const names = await sql`select form, kind, source from narrator_names where narrator_id = ${id}`;
  const statements = await sql`
    select c.critic, c.text_verbatim, c.via, c.reason, c.is_researcher, w.title as work, lo.hadith_no, lo.page
    from critic_statements c left join locations lo on lo.id = c.location_id left join works w on w.id = lo.work_id
    where c.target_type = 'راو' and c.target_id = ${id}`;
  const mentions = await sql`
    select distinct l.mention_text, w.title as work, w.author, lo.hadith_no, r.slug as route, r.cluster_id
    from route_links l join routes r on r.id = l.route_id left join locations lo on lo.id = l.location_id left join works w on w.id = lo.work_id
    where l.narrator_id = ${id} and l.mention_text is not null order by r.slug`;
  const appears = await sql`
    select r.slug, r.cluster_id, c.label as madar from route_links l join routes r on r.id = l.route_id join clusters c on c.id = r.cluster_id
    where l.narrator_id = ${id} and l.location_id is null order by r.slug`;
  const pairs = await sql`
    select s.display_name as student, t.display_name as teacher, p.hearing, p.relation, p.evidence
    from pair_facts p join narrators s on s.id = p.student_id join narrators t on t.id = p.teacher_id
    where p.student_id = ${id} or p.teacher_id = ${id}`;
  return { n, names, statements, mentions, appears, pairs };
}

export async function getPolicies() {
  return sql`select * from policies order by (value is null), key`;
}

// Match by narrator ID, including source-specific chains. A shared narrator
// identifies candidates for review, never proof that a ruling depends on them.
export async function narratorImpact(id:number) {
 return sql`
   with recursive affected as (
     select distinct r.id, r.slug, r.cluster_id, r.hadith_id
     from route_links l join routes r on r.id=l.route_id
     where l.narrator_id=${id}
   ), lineage(route_id, cid) as (
     select id,cluster_id from affected
     union
     select a.route_id,(to_jsonb(c)->>'parent_id')::int from lineage a
     join clusters c on c.id=a.cid where (to_jsonb(c)->>'parent_id') is not null
   )
   select r.id,r.slug,r.cluster_id,c.label,h.id as hadith,h.title,
     (select json_agg(json_build_object('id',j.id,'target',j.target_type,'body',j.verdict_text,'status',j.status) order by j.id desc)
      from judgments j where (j.target_type='طريق' and j.target_id=r.id)
       or (j.target_type='مخرج' and exists(select 1 from lineage a where a.route_id=r.id and a.cid=j.target_id))
       or (j.target_type='حديث' and j.target_id=r.hadith_id)
       or (j.target_type='لفظة' and exists(select 1 from variant_readings v where v.route_id=r.id and v.variant_point_id=j.target_id))
       or (j.target_type='صلة' and exists(select 1 from pair_facts f
         join route_links a on a.narrator_id=f.student_id
         join route_links b on b.route_id=a.route_id and b.position=a.position+1 and b.narrator_id=f.teacher_id and b.location_id is not distinct from a.location_id
         where f.id=j.target_id and a.route_id=r.id and ${id} in (f.student_id,f.teacher_id)))
     ) as judgments
   from affected r join hadiths h on h.id=r.hadith_id
   left join clusters c on c.id=r.cluster_id order by h.id,c.id,r.slug`;
}

// Read each route once, retaining distinct witness IDs and their own citations.
export async function supportPaths(after:number,only:number|null,hadith:number|null=null) {
 return sql`select r.id,coalesce(r.slug,r.id::text) as code,r.cluster_id as cluster,r.hadith_id as hadith,h.title,
 c.sahabi_id as companion,r.sahabi_as_named as naming,r.status,r.kind,to_jsonb(r)->>'usable' as usable,r.wording,
 coalesce((select json_agg(json_build_object('id',l.narrator_id,'companion',n.is_sahabi,'name',coalesce(n.display_name,l.mention_text,''),'position',l.position) order by l.position)
 from route_links l left join narrators n on n.id=l.narrator_id where l.route_id=r.id and l.location_id is null),'[]'::json) as chain,
 coalesce((select json_agg(json_build_object('id',wi.id,'text',wi.matn_text,'omitted',to_jsonb(wi)->>'matn_omitted','location',lo.id,
 'variant',exists(select 1 from route_links alt where alt.route_id=r.id and alt.location_id=lo.id)
 and (select jsonb_agg(jsonb_build_array(z.position,z.narrator_id) order by z.position) from route_links z where z.route_id=r.id and z.location_id=lo.id and z.position>0)
 is distinct from (select jsonb_agg(jsonb_build_array(z.position,z.narrator_id) order by z.position) from route_links z where z.route_id=r.id and z.location_id is null),
 'source',concat_ws(' · ',w.author,w.title,lo.cited_as,concat_ws('/',lo.volume,lo.page),lo.hadith_no,e.label)) order by lo.id,wi.id)
 from route_sources rs join locations lo on lo.id=rs.location_id join works w on w.id=lo.work_id
 left join editions e on e.id=lo.edition_id left join witnesses wi on wi.location_id=lo.id
 where rs.route_id=r.id and not exists(select 1 from location_links ll where ll.a=lo.id)),'[]'::json) as texts
 from routes r join hadiths h on h.id=r.hadith_id left join clusters c on c.id=r.cluster_id
 where r.id>${after} and (${only}::int is null or r.id=${only}) and (${hadith}::int is null or r.hadith_id=${hadith}) order by r.id limit 200`;
}

// One row per recorded statement. Avoid multiplying a narrator's statement
// by the number of chains that happen to contain the narrator.
export async function criticRecords() {
 return sql`select c.id,c.critic,c.critic_id,author.display_name as canonical,
 c.text_verbatim as body,c.via,c.target_type as kind,c.target_id as subject,
 c.scope_teacher_id as teacher,teacher.display_name as teacher_name,
 c.based_on_narrator_id as basis,basis.display_name as basis_name,
 c.explained,c.reason,c.is_researcher as researcher,c.verdict_kind as verdict,
 case c.target_type when 'راو' then n.display_name when 'مخرج' then m.label
 when 'طريق' then r.slug when 'لفظة' then v.description when 'حديث' then h.title
 when 'صلة' then concat_ws(' عن ',student.display_name,mentor.display_name) end as label,
 coalesce(m.id,r.cluster_id,v.cluster_id) as cluster,
 coalesce(m.hadith_id,r.hadith_id,v.hadith_id,h.id) as hadith,hd.title as hadith_title,
 f.student_id as student,f.teacher_id as mentor,
 c.location_id as location,w.title as work,w.author,lo.cited_as,lo.volume,lo.page,lo.hadith_no,e.label as edition
 from critic_statements c
 left join narrators author on author.id=c.critic_id
 left join narrators teacher on teacher.id=c.scope_teacher_id
 left join narrators basis on basis.id=c.based_on_narrator_id
 left join narrators n on c.target_type='راو' and n.id=c.target_id
 left join clusters m on c.target_type='مخرج' and m.id=c.target_id
 left join routes r on c.target_type='طريق' and r.id=c.target_id
 left join variant_points v on c.target_type='لفظة' and v.id=c.target_id
 left join hadiths h on c.target_type='حديث' and h.id=c.target_id
 left join hadiths hd on hd.id=coalesce(m.hadith_id,r.hadith_id,v.hadith_id,h.id)
 left join pair_facts f on c.target_type='صلة' and f.id=c.target_id
 left join narrators student on student.id=f.student_id
 left join narrators mentor on mentor.id=f.teacher_id
 left join locations lo on lo.id=c.location_id
 left join works w on w.id=lo.work_id left join editions e on e.id=lo.edition_id
 order by c.id`;
}

// One context per Hadith and madar, not one copy of a quotation per route.
// Narrator and hearing statements remain indirect even when the chain matches.
export async function criticContexts() {
 return sql`
  with chain as (
   select distinct r.hadith_id,r.cluster_id,l.narrator_id,b.narrator_id as teacher
   from routes r join route_links l on l.route_id=r.id and l.location_id is null
   left join route_links b on b.route_id=r.id and b.location_id is null and b.position=l.position+1
   where l.narrator_id is not null
  ), links as (
   select c.id as statement_id,d.hadith_id,d.cluster_id
   from critic_statements c join chain d on d.narrator_id=c.target_id
   where c.target_type='راو' and (c.scope_teacher_id is null or c.scope_teacher_id=d.teacher)
   union
   select c.id,d.hadith_id,d.cluster_id from critic_statements c
   join pair_facts f on f.id=c.target_id join chain d on d.narrator_id=f.student_id and d.teacher=f.teacher_id
   where c.target_type='صلة'
  )
  select statement_id,hadith_id,cluster_id from links order by statement_id,hadith_id,cluster_id`;
}
