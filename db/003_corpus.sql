-- مكتبة النصوص: كتب OpenITI مقطعة إلى أحاديث وأسانيد
create table if not exists takhrij.corpus_books (
  id serial primary key,
  uri text unique not null,          -- معرف النسخة في OpenITI
  title text not null,
  author text,
  author_death int,
  editor text,
  publisher text,
  edition_no text,
  source text default 'OpenITI',
  work_id int references takhrij.works(id)
);
create table if not exists takhrij.corpus_records (
  id serial primary key,
  book_id int not null references takhrij.corpus_books(id) on delete cascade,
  seq int not null,                  -- ترتيبه في الكتاب
  hadith_no text,
  volume int,
  page int,
  raw text not null,
  norm text not null
);
create table if not exists takhrij.corpus_segments (
  id serial primary key,
  record_id int not null references takhrij.corpus_records(id) on delete cascade,
  seq int not null,
  norm text not null,
  isnad text,
  matn text,
  chain jsonb                        -- [{"phrase":"حدثنا","name":"شعبه"}, ...]
);
create index if not exists corpus_records_book_no on takhrij.corpus_records(book_id, hadith_no);
create index if not exists corpus_segments_matn_trgm on takhrij.corpus_segments using gin (matn extensions.gin_trgm_ops);
create index if not exists corpus_segments_isnad_trgm on takhrij.corpus_segments using gin (isnad extensions.gin_trgm_ops);
create index if not exists corpus_records_book on takhrij.corpus_records(book_id);
create index if not exists corpus_segments_record on takhrij.corpus_segments(record_id);
