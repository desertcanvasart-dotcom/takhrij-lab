"""قياس البحث الآلي على العمل اليدوي في الحديث الأول."""
import sys, re, collections, psycopg
from arabic import norm
from search import Searcher

URI = {"ابن ماجه": ["IbnMaja.Sunan"], "الترمذي": ["Tirmidhi.Sunan"], "النسائي": ["Nasai.SunanSughra", "Nasai.SunanKubra"],
       "الدارقطني": ["Daraqutni.Sunan"], "البيهقي": ["Bayhaqi.SunanKubra"],
       "أحمد": ["IbnHanbal.Musnad"], "أحمد بن حنبل": ["IbnHanbal.Musnad"],
       "أبو نعيم": ["MacrifatSahaba"], "أبو نعيم الأصبهاني": ["MacrifatSahaba"], "أبو نعيم، المعرفة": ["MacrifatSahaba"],
       "أبو نعيم، معرفة الصحابة": ["MacrifatSahaba"],
       "الطبراني": ["Tabarani.MucjamKabir", "Tabarani.MucjamAwsat"], "الطبراني، الأوسط": ["Tabarani.MucjamAwsat"],
       "البخاري": ["Bukhari.TarikhKabir"], "البخاري، التاريخ الكبير": ["Bukhari.TarikhKabir"],
       "الطحاوي": ["Tahawi.SharhMacani"], "الطحاوي، شرح المعاني": ["Tahawi.SharhMacani"],
       "أبو داود": ["AbuDawudSijistani.Sunan"], "أبو داود السجستاني": ["AbuDawudSijistani.Sunan"],
       "عبد الرزاق الصنعاني": ["CabdRazzaq"], "عبد الرزاق": ["CabdRazzaq"],
       "ابن أبي شيبة": ["IbnAbiShayba.Musannaf"], "ابن أبي شيبة، المصنف": ["IbnAbiShayba.Musannaf"],
       "أبو يعلى الموصلي": ["AbuYaclaMawsili.Musnad"]}
AUTHOR_BOOK = dict(URI)

COMMON = {"محمد", "احمد", "علي", "عبد الله", "عبيد الله", "عبد الرحمن", "ابراهيم", "اسماعيل", "الحسن", "الحسين", "يحيي", "عمر", "عثمان", "ابو بكر"}

def keys(name):
    """صور مختصرة لاسم الراوي كما ترد في الأسانيد (للقياس فقط)."""
    n = norm(name).replace("ﷺ", "").strip()
    t = n.split()
    ks = {n}
    if t and t[0] == "ابو" and len(t) >= 2:
        ks |= {"ابو " + t[1], "ابي " + t[1], "ابا " + t[1]}
        if len(t) > 2:
            ks |= keys(" ".join(t[2:]))
    elif "بن" in t:
        k = t.index("بن")
        ism = " ".join(t[:k])
        if k + 1 < len(t):
            ks.add(ism + " بن " + t[k + 1])
        if ism not in COMMON:
            ks.add(ism)
    elif t and " ".join(t[:1]) not in COMMON:
        ks.add(t[0])
    if len(t) >= 2 and t[-1].startswith("ال") and len(t[-1]) > 4:
        ks.add(t[-1])
    return {k for k in ks if len(k) >= 3}

def main(dsn, seed):
    s = Searcher(dsn)
    ids = dict((u, i) for i, u in psycopg.connect(dsn).execute("select id, uri from takhrij.corpus_books"))
    def bid(part): return [i for u, i in ids.items() if part in u]
    for a in URI:
        AUTHOR_BOOK[a] = [i for p in URI[a] for i in bid(p)]
    sughra, kubra = bid("Nasai.SunanSughra"), bid("Nasai.SunanKubra")
    hits = {}
    for sd in seed.split("|"):          # عدة ألفاظ للحديث، كما يفعل الباحث
        _, rare, h = s.run(sd)
        for k, v in h.items():
            hits.setdefault(k, v)
    con = psycopg.connect(dsn)
    rows = con.execute("""
      select distinct r.slug, c.slug, coalesce(w.author, ''), w.title, rs.via_text
      from takhrij.route_sources rs join takhrij.routes r on r.id=rs.route_id
      left join takhrij.clusters c on c.id=r.cluster_id
      join takhrij.locations l on l.id=rs.location_id join takhrij.works w on w.id=l.work_id
      where coalesce(rs.via_text, '') = '' """).fetchall()
    gold = []
    seen = set()
    for slug, cl, author, title, via in rows:
        key_ = author if author in URI else (title if title in URI else None)
        if author == "البخاري" and "العلل" in title: key_ = None
        if author in ("الترمذي",) and "العلل" in title: key_ = None
        if not key_ or (slug, key_) in seen: continue
        seen.add((slug, key_)); gold.append((slug, cl or "-", key_, title))
    chains = collections.defaultdict(list)
    for slug, pos, name in con.execute("""select r.slug, rl.position, n.display_name from takhrij.route_links rl
        join takhrij.routes r on r.id=rl.route_id join takhrij.narrators n on n.id=rl.narrator_id
        where rl.location_id is null and rl.position > 0 order by r.slug, rl.position"""):
        chains[slug].append(name)
    found = 0; rows = []
    for slug, cl, author, title in gold:
        books = AUTHOR_BOOK[author]
        if author == "النسائي":
            books = kubra if "الكبرى" in title else sughra
        chain = [c for c in chains[slug] if "النبي" not in c][:-1] or chains[slug]   # دون الصحابي
        if author.startswith("أحمد"):
            chain = [c for c in chain if "أحمد بن حنبل" not in c]          # المصنف نفسه لا يرد في نص كتابه
        best = None
        for i, (why, cov) in hits.items():
            r = s.rows[i]
            if r[2] not in books: continue
            isn = r[9] or ""
            m = sum(1 for nm in chain if any(k in isn for k in keys(nm)))
            if best is None or m > best[0]:
                best = (m, r[4], why)
        ok = best and best[0] >= max(1, len(chain) - 1)
        found += bool(ok)
        rows.append((slug, cl, author, title, len(chain), best, ok))
    for slug, cl, author, title, n, best, ok in rows:
        print(f"{'✓' if ok else '✗'} {slug:5} {cl:7} {author:10} {title[:14]:14} رواة {n}  أفضل تطابق: {best}")
    print(f"\nوُجد {found} من {len(rows)} طريقًا (طريق×كتاب) في الكتب المحمّلة؛ طرق فريدة وُجدت: {len({r[0] for r in rows if r[6]})} من {len({r[0] for r in rows})}")
    return rows, hits, s

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])

def all_hits(dsn, seed):
    rows, hits, s = main(dsn, seed)
    print("\nكل ما اقترحته الأداة:")
    for i, (why, c) in sorted(hits.items(), key=lambda kv: (s.rows[kv[0]][2], s.rows[kv[0]][7], s.rows[kv[0]][8])):
        r = s.rows[i]
        print(f"{r[3][:20]:20} {r[4]:>6} {r[5]}/{r[6]} ق{r[8]} {c:.2f} {why[:55]:55} | {(r[9] or '')[:90]}")
