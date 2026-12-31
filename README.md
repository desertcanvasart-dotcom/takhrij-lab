# مختبر تخريج الحديث — النسخة الأولى (عرض فقط)

الأداة تعرض النصوص والأدلة والقرائن، والحكم للباحث.

## التشغيل على Supabase
1. افتح SQL Editor في المشروع، ونفّذ `db/001_schema.sql` ثم `db/002_seed_hadith1.sql`. كل الجداول داخل مخطط `takhrij`، فلا تتعارض مع أي جداول أخرى في المشروع.
2. خذ رابط الاتصال من Connect ← Transaction pooler (المنفذ 6543).

## المتغيرات
- `DATABASE_URL`: رابط الاتصال السابق.
- `APP_USER` و `APP_PASSWORD`: اسم الدخول وكلمته. الموقع مغلق بهما، لأننا وعدنا الشاملة ألا نُخرج نصوصها خارج التجربة.

## التشغيل
```
npm install
npm run dev        # محليًا
npm run build && npm start
```
للنشر على Vercel: استورد المستودع، وضع المتغيرات الثلاثة في Environment Variables.

## الصفحات
- `/` الأحاديث
- `/hadith/[id]` المدارات
- `/madar/[id]` صفحة المدار: الرواة عنه، أقوال الأئمة، القرائن، مواضع الاختلاف، الطرق بنصوصها من مصادرها، الاتصال والتعيين، مشكلات الطبعات
- `/narrator/[id]` الراوي
- `/settings` إعدادات المسائل الخلافية

### دفتر الباحث 2.9

من جهازك الأول افتح دفتر الباحث واختر «تفعيل المزامنة». احفظ الرمز في مدير كلمات المرور. على أي جهاز آخر الصق الرمز واختر «ربط الجهاز». لا تنشئ رمزًا جديدًا للجهاز الثاني. تُدمج الدفاتر المحلية لكل المدارات عند الربط. إذا اختلف تعديلان تُحفظ النسختان. يفصل «فصل الجهاز» هذا المتصفح فقط ولا يُبطل الرمز. احتفظ بنسخة احتياطية قبل مسح بيانات المتصفح.

Notebook sync uses the existing DATABASE_URL. The first request to /api/notebook initializes takhrij.research_owners and takhrij.research_books in a transaction. The app role needs schema creation rights and must own these tables. GET returns readiness only. Use HTTPS and keep the shared site login enabled. The device stores a bearer code in localStorage. The database stores its SHA-256 digest and readable research text. Exclude X-Notebook-Key and request bodies from logging. There is no recovery service for lost codes. Requests are limited to 4 MiB per study. Run node --experimental-strip-types tests/ilal.test.mjs with Node 22.

### لوحة التحقيق 3.0

افتح «لوحة التحقيق والعلل» في أي مدار. تُجمع المسائل من طرق الدراسة بعد استبعاد ما وُسم بأنه لا يُستشهد به. تعرض البطاقة الأوجه، والأسانيد المتطابقة بحسب ترتيب معرّفات الرواة، والنقول المطابقة لنطاق الطريق أو الراوي أو صلته بشيخه، والسياق العام على حدة. تشمل مهام التوثيق نقص الإحالة أو السند أو الشاهد النصي والتعارضات الزمنية المرصودة.

حدّد مستندًا واكتب التعليل لحفظ المراجعة، أو دوّن سبب التأجيل. تُحفظ المراجعات في دفتر الباحث وتخضع لإعداد المزامنة نفسه. تحل المراجعة الجديدة محل السابقة للمسألة نفسها. عند تعارض نسختين راجعهما واحفظ مراجعة موحّدة. تغيّر الأوجه أو المستندات المرتبطة قد يعيد فتح المسألة مع بقاء المراجعة القديمة في الدفتر. النسبة هي عدد المسائل ذات المراجعة المكتملة الواحدة مقسومًا على مجموع المسائل الحالية، ولا تفيد حكمًا على صحة الحديث.
