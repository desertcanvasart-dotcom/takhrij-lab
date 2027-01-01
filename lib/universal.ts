import { sql } from "./db";
import { normalizeSearch, marks, type Hit } from "./searchText";
export async function lookup(input: string, madar: number | null) {
  const query = normalizeSearch(input);
  if (!query) return [];
  const rows = await sql<Hit[]>`
 with recursive scope(id,hid) as (
 select id,hadith_id from clusters where ${madar}::int is null or id=${madar}
 union select c.id,c.hadith_id from clusters c join scope s on (to_jsonb(c)->>'parent_id')::int=s.id and c.hadith_id=s.hid
 ), studies as (
 select id,hid,'/madar/'||coalesce(${madar}::int,id)||'#' as base from scope
 ), paths as (
 select r.*,s.base,s.base||r.slug as url from routes r join studies s on r.cluster_id=s.id
 ), sources as (
 select p.slug,p.url,rs.location_id,l.cited_as,l.volume,l.page,l.hadith_no,w.title,w.author
 from paths p join route_sources rs on rs.route_id=p.id join locations l on l.id=rs.location_id join works w on w.id=l.work_id
 ), docs(kind,label,body,href) as (
 select 'حديث',title,'حديث '||id,'/hadith/'||id from hadiths where ${madar}::int is null or id in (select hid from scope)
 union all select 'مدار',label,'مدار '||id,'/madar/'||id from clusters where id in (select id from scope)
 union all select 'طريق',slug,concat_ws(' · ',status,wording,note),url from paths
 union all select distinct 'راوٍ',n.display_name,coalesce(n.full_name,n.display_name),p.base||'person-'||n.id
 from paths p join route_links l on l.route_id=p.id and l.location_id is null join narrators n on n.id=l.narrator_id
 union all select 'مصدر',title,concat_ws(' · ',slug,author,cited_as,volume,page,hadith_no),url from sources
 union all select distinct 'متن',s.title||' · '||s.slug,w.matn_text,s.url from sources s join witnesses w on w.location_id=s.location_id where nullif(w.matn_text,'') is not null
 union all select distinct 'قول ناقد',c.critic,concat_ws(' · ',c.text_verbatim,c.reason),s.base||'critic-'||c.id
 from studies s join critic_statements c on c.location_id is not null and (
 (c.target_type='مخرج' and c.target_id=s.id) or
 (c.target_type='طريق' and exists(select 1 from paths p where p.cluster_id=s.id and p.id=c.target_id)) or
 (c.target_type in ('لفظة','راو','حديث') and exists(select 1 from paths p join route_sources rs on rs.route_id=p.id where p.cluster_id=s.id and rs.location_id=c.location_id)))
 union all select distinct 'قرار علمي',concat_ws(' · ',j.by_whom,j.target_type,j.target_id),concat_ws(' · ',j.verdict_text,j.reasoning,j.rajih),s.base||'decision-'||j.id
 from studies s join judgments j on
 (j.target_type='حديث' and j.target_id=s.hid) or (j.target_type='مخرج' and j.target_id=s.id) or
 (j.target_type='طريق' and exists(select 1 from paths p where p.cluster_id=s.id and p.id=j.target_id)) or
 (j.target_type='لفظة' and exists(select 1 from variant_points v where v.id=j.target_id and v.hadith_id=s.hid and (v.cluster_id is null or v.cluster_id=s.id))) or
 (j.target_type='صلة' and exists(select 1 from pair_facts f join route_links a on a.narrator_id=f.student_id join route_links b on b.route_id=a.route_id and b.position=a.position+1 and b.narrator_id=f.teacher_id join paths p on p.id=a.route_id where f.id=j.target_id and p.cluster_id=s.id and a.location_id is null and b.location_id is null))
 ), matches as (
 select *,strpos(regexp_replace(translate(lower(concat_ws(' ',label,body)),${"أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩" + marks},'اااايهوي0123456789'),'[[:space:]]+',' ','g'),${query}) pos from docs
 ), ranked as (
 select *,row_number() over(partition by kind order by pos,href,label,body) rn from matches where pos>0
 )
 select kind,coalesce(label,kind) label,substring(body from greatest(1,pos-length(coalesce(label,''))-55) for 240) body,href
 from ranked where rn<=8 order by (lower(label)=${query}) desc nulls last,pos,rn,kind,href`;
  return rows;
}
