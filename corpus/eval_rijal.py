"""قياس تعريف الرواة على أسانيد الحديث الأول (الأسماء كما وردت في المصادر، والراوي الذي عيّنه الباحث)."""
import sys, re, collections, psycopg
from identify import Rijal, canon

def map_gold(R, con):
    """ربط رواة عمل الباحث بتراجم التهذيب: الاسم والأب والنسبة"""
    m = {}
    for nid, disp, full in con.execute("select id, display_name, full_name from takhrij.narrators"):
        best = None
        for name in [disp + " " + (full or ""), disp]:
            c = canon(name)
            toks = set(c.split())
            for cand in R.candidates(c, limit=200):
                r = R.n[cand]
                nas = set(canon(r[1] or "").split()) - {"بن"}
                kun = set(" ".join(r[2] or []).split())
                nis = set(r[3] or [])
                core = set(canon(" بن ".join((r[1] or "").split(" بن ")[:2])).split()) - {"بن"}
                if not core or not core <= toks:      # الاسم واسم الأب كلاهما في اسم الباحث
                    continue
                sc = len(nas & toks) * 2 + len(nis & toks) + len(kun & toks) - len(nas - toks) * 0.3
                if best is None or sc > best[0]:
                    best = (sc, cand)
        if best and best[0] >= 3:
            m[nid] = best[1]
    return m

def main(dsn, verbose=False):
    R = Rijal(dsn)
    con = psycopg.connect(dsn)
    gold = map_gold(R, con)
    rows = con.execute("""select (rl.route_id, rl.location_id), rl.position, rl.mention_text, rl.narrator_id, n.display_name
        from takhrij.route_links rl join takhrij.narrators n on n.id = rl.narrator_id
        where rl.location_id is not null order by rl.route_id, rl.location_id, rl.position""").fetchall()
    chains = collections.defaultdict(list)
    for loc, pos, men, nid, disp in rows:
        chains[loc].append((men, nid, disp))
    tot = ok = nocand = unmapped = 0
    errors = []
    for loc, ch in chains.items():
        res = R.resolve([m for m, _, _ in ch])
        for (men, nid, disp), ranked in zip(ch, res):
            if "النبي" in disp:
                continue
            if re.match(r"^(?:رجل|رجلا|امراه)", canon(men or "")):
                continue          # المبهم يُعرَّف بالبحث لا بالاسم
            if nid not in gold:
                unmapped += 1; continue
            tot += 1
            if not ranked:
                nocand += 1; errors.append((men, disp, "لا مرشح")); continue
            if ranked[0][0] == gold[nid]:
                ok += 1
            else:
                errors.append((men, disp, R.label(ranked[0][0])))
    print(f"رواة عمل الباحث المربوطون بالتهذيب: {len(gold)} من {con.execute('select count(*) from takhrij.narrators').fetchone()[0]}")
    print(f"حلقات قيست: {tot} — صحيح {ok} ({ok/tot:.0%})، بلا مرشح {nocand}، خطأ {tot-ok-nocand}؛ حلقات لراوٍ غير مربوط: {unmapped}")
    if verbose:
        for e in errors: print("  ✗", e)
    return gold, R

if __name__ == "__main__":
    main(sys.argv[1], "-v" in sys.argv)

def confirmed_stats(dsn):
    """دقة التعريف «المؤكد» (له صلة بجاره) مقابل غير المؤكد"""
    R = Rijal(dsn); con = psycopg.connect(dsn); gold = map_gold(R, con)
    rows = con.execute("""select (rl.route_id, rl.location_id), rl.position, rl.mention_text, rl.narrator_id, n.display_name
        from takhrij.route_links rl join takhrij.narrators n on n.id = rl.narrator_id
        where rl.location_id is not null order by rl.route_id, rl.location_id, rl.position""").fetchall()
    chains = collections.defaultdict(list)
    for loc, pos, men, nid, disp in rows: chains[loc].append((men, nid, disp))
    st = collections.Counter()
    for ch in chains.values():
        res = R.resolve([m for m, _, _ in ch])
        for (men, nid, disp), r in zip(ch, res):
            if not r or "النبي" in disp or nid not in gold: continue
            conf = bool(r[0][2]) or (len(r) == 1 and len(canon(men).split()) >= 3)
            st[(conf, r[0][0] == gold[nid])] += 1
    for conf in (True, False):
        t = st[(conf, True)] + st[(conf, False)]
        print(("مؤكد" if conf else "غير مؤكد"), t, f"صحيح {st[(conf, True)]} ({st[(conf, True)]/max(t,1):.0%})")
