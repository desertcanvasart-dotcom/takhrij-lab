-- قاعدة الرواة: تهذيب الكمال (بشار عواد، الرسالة ط1 1400) + تقريب التهذيب (عوامة ط1 1406)
create table if not exists takhrij.rijal_narrators (
  id serial primary key,
  tk_no int,                     -- رقم الترجمة في تهذيب الكمال
  codes text,                    -- رموز من أخرج له
  heading text,                  -- ترويسة الترجمة كما في التهذيب
  ism text, father text, nasab text,
  kunyas text[], nisbas text[],
  taqrib_no int, taqrib_text text,
  grade text,                    -- حكم ابن حجر في التقريب
  tabaqa text, death text,
  narrator_id int references takhrij.narrators(id)   -- ربطه براوٍ في عمل الباحث
);
create table if not exists takhrij.rijal_aliases (
  narrator_id int not null references takhrij.rijal_narrators(id) on delete cascade,
  form text not null,            -- صورة الاسم مطبّعة
  kind text,
  primary key (form, narrator_id)
);
create table if not exists takhrij.rijal_links (
  id serial primary key,
  narrator_id int not null references takhrij.rijal_narrators(id) on delete cascade,
  role text not null check (role in ('شيخ', 'تلميذ')),
  name_norm text not null,
  seq int,
  linked_id int references takhrij.rijal_narrators(id)
);
create table if not exists takhrij.rijal_notes (
  narrator_id int not null references takhrij.rijal_narrators(id) on delete cascade,
  seq int, text text
);
create index if not exists rijal_aliases_nid on takhrij.rijal_aliases(narrator_id);
create index if not exists rijal_links_nid on takhrij.rijal_links(narrator_id, role);
create index if not exists rijal_links_name on takhrij.rijal_links(name_norm);
create index if not exists rijal_notes_nid on takhrij.rijal_notes(narrator_id);
