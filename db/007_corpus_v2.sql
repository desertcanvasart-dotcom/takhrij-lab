-- المكتبة الموسعة (16 كتابًا) — شغّله قبل استرجاع corpus-16-books.dump
-- يفرّغ المكتبة القديمة ويحذف عمود التقطيع المخزَّن (صار يُحسب عند العرض، ويوفّر نحو 90 ميغابايت)
truncate takhrij.corpus_books restart identity cascade;
alter table takhrij.corpus_segments drop column if exists chain;
