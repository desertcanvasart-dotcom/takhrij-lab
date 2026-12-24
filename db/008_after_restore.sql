-- بعد استرجاع corpus-16-books.dump: إعادة حساب تكرار الكلمات للبحث
refresh materialized view takhrij.corpus_word_df;
analyze takhrij.corpus_segments;
analyze takhrij.corpus_records;
