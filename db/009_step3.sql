-- الخطوة الثالثة: المدارات المتداخلة، حالة «لا يُستشهد به»، ترتيب المصادر بوفاة المصنف
set search_path = takhrij, public;

-- مدار فرعي داخل مدار (كما في الحديث الثاني: أنس ← خلف / إبراهيم بن عبيد / وكيع)
alter table clusters add column if not exists parent_id int references takhrij.clusters(id);
alter table clusters add column if not exists madar_narrator_id int references takhrij.narrators(id);

-- حكم الباحث على صلاحية الطريق للاعتبار: الشديد الضعف لا يدخل الترجيح
alter table routes add column if not exists usable text check (usable in ('يُستشهد به', 'لا يُستشهد به'));
alter table routes add column if not exists usable_reason text;
alter table routes add column if not exists usable_by text;
alter table routes add column if not exists usable_at timestamptz;

-- ترتيب المصادر: الصحيحان أولًا ثم بوفاة المصنف
alter table works add column if not exists sort_group smallint not null default 2;
update works set sort_group = 1
where (title like '%صحيح%' and (coalesce(author, '') || title) ~ '(البخاري|مسلم)') or title ~ '^(صحيح البخاري|صحيح مسلم|الجامع الصحيح)';

-- وفيات أصحاب الإحالات المختصرة (الأعمال التي أُدخلت باسم المصنف وحده)
update works w set author_death = d.y from (values
  ('السراج', 313), ('ابن القطان، زياداته', 345), ('ابن شاهين', 385), ('الطحاوي', 321), ('الطبراني', 360), ('ابن الجوزي', 597),
  ('ابن حزم', 456), ('أبو يعلى', 307), ('ابن أبي شيبة', 235), ('أحمد', 241), ('مسدد', 228), ('ابن أبي عاصم', 287),
  ('أبو نعيم الفضل', 219), ('أبو نعيم', 430), ('الترمذي', 279), ('ابن الأثير', 630), ('الدولابي', 310), ('الطوسي', 312),
  ('ابن أخي ميمي', 390), ('البخاري', 256), ('ابن قانع', 351), ('ابن منده', 395), ('الدارقطني', 385), ('الطيالسي', 204),
  ('المزي', 742), ('النسائي', 303), ('ابن حبان', 354), ('البغوي', 317), ('أبو داود', 275), ('ابن أبي يعلى', 526),
  ('الفسوي', 277), ('ابن عبد البر', 463), ('ابن المنذر', 319), ('الحاكم', 405)
) as d(prefix, y)
where w.author_death is null and (w.title = d.prefix or w.title like d.prefix || '،%')
  -- الأطول أولًا: «أبو نعيم الفضل» قبل «أبو نعيم»
  and not exists (select 1 from (values ('أبو نعيم الفضل'), ('ابن أبي يعلى'), ('ابن القطان، زياداته')) l(p)
                  where length(l.p) > length(d.prefix) and l.p like d.prefix || '%' and (w.title = l.p or w.title like l.p || '%'));
update works set author_death = 345 where author_death is null and title like 'ابن القطان، زياداته%';
