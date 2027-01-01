-- دفتر الباحث في قاعدة البيانات (كان يُنشأ من داخل التطبيق، ويُحفظ افتراضيًا في المتصفح وحده)
set search_path = takhrij, public;

create table if not exists research_owners (digest text primary key);
create table if not exists research_books (
  owner_digest text references research_owners(digest),
  cluster_id integer references clusters(id),
  revision integer not null,
  entries jsonb not null,
  primary key (owner_digest, cluster_id)
);

-- الدفتر المشترك للمشروع: كل من دخل التطبيق (خلف كلمة المرور) يكتب فيه، بلا رمز
insert into research_owners(digest) values ('project') on conflict do nothing;

-- كل ملاحظة أو قرار صفًّا مستقلًا: من كتبه ومتى، وهل حُذف. يُستعلم عنه ولا يُفقد بحذف المتصفح.
create table if not exists research_entries (
  owner_digest text not null references research_owners(digest),
  cluster_id integer not null references clusters(id),
  entry_key text not null,                 -- معرّف القرار أو بصمة الملاحظة
  kind text not null,                      -- قرار / مراجعة / رأي / موضع / ملاحظة
  thread text,
  title text not null,
  body text not null,
  source text not null,
  payload jsonb not null,
  created_by text,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (owner_digest, cluster_id, entry_key)
);
create index if not exists research_entries_cluster on research_entries(cluster_id) where removed_at is null;

alter table research_owners enable row level security;
alter table research_books enable row level security;
alter table research_entries enable row level security;
revoke all on research_owners, research_books, research_entries from public;
