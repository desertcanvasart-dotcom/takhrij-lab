-- تكرار كل كلمة في متون المكتبة (لوزن ندرة الكلمات في البحث)
-- أعد تشغيل: refresh materialized view takhrij.corpus_word_df;  بعد إضافة كتب جديدة
drop materialized view if exists takhrij.corpus_word_df;
create materialized view takhrij.corpus_word_df as
select w as word, count(distinct id)::int as df
from (
  select s.id,
         regexp_replace(t, '^(وب|فب|ول|فل|وال|فال|بال|كال|لل|ال|و|ف|ب|ل)(?=[^ ]{3,})', '') as w
  from takhrij.corpus_segments s,
       regexp_split_to_table(coalesce(nullif(s.matn, ''), s.isnad, ''), ' ') as t
) x
where length(w) > 1
group by w;
create unique index corpus_word_df_word on takhrij.corpus_word_df(word);
