# مكتبة النصوص والبحث الآلي عن الطرق

## الملفات
- `arabic.py`: تطبيع النص، وتقطيع الإسناد إلى رواة بصيغ الأداء، وتمييز التحويل والشيخين المقرونين.
- `openiti.py`: قراءة ملف OpenITI وتقطيعه إلى أحاديث مرقمة مع الجزء والصفحة وبيانات الطبعة.
- `load.py`: تحميل الكتب إلى جداول `corpus_*` (المخطط في `db/003_corpus.sql`).
- `search.py`: البحث عن طرق حديث انطلاقًا من متن واحد، في ثلاث مراحل، ومع كل نتيجة سبب ظهورها.
- `eval_gold.py`: قياس البحث على الطرق التي جمعناها يدويًا في الحديث الأول.

## التشغيل
```
pip install -r requirements.txt
git clone --depth 1 --filter=blob:none --no-checkout https://github.com/OpenITI/0275AH
git -C 0275AH checkout HEAD -- data/0273IbnMaja/0273IbnMaja.Sunan/0273IbnMaja.Sunan.Shamela0001198-ara1
python3 load.py "$DATABASE_URL" 0275AH/data/0273IbnMaja/0273IbnMaja.Sunan/0273IbnMaja.Sunan.Shamela0001198-ara1
python3 search.py "$DATABASE_URL" "نهى أن يتوضأ الرجل بفضل وضوء المرأة"
python3 eval_gold.py "$DATABASE_URL" "نهى أن يتوضأ الرجل بفضل وضوء المرأة"
```

## النسخ المستعملة في التجربة الأولى
| الكتاب | نسخة OpenITI | الطبعة |
|---|---|---|
| سنن ابن ماجه | Shamela0001198 | عبد الباقي |
| سنن الترمذي | Shamela0001435 | شاكر، الحلبي ط2 1395 |
| المجتبى | Shamela0000829 | أبو غدة ط2 1406 |
| السنن الكبرى للنسائي | Shamela0008361 | شلبي، الرسالة ط1 1421 |
| سنن الدارقطني | Shamela0009771 | الأرنؤوط وآخرون، الرسالة ط1 1424 |
| السنن الكبرى للبيهقي | Shamela0007861 | عطا، العلمية ط3 1424 |

نسخ OpenITI المأخوذة من الشاملة تحمل حقوق الشاملة، فلا تُعرض خارج التجربة المغلقة قبل ردّهم.
