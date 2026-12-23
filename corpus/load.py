"""تحميل كتب OpenITI إلى قاعدة البيانات: python3 load.py DATABASE_URL ملف [ملف...]"""
import sys, json, re, psycopg
from openiti import records
from arabic import chain_and_matn

def main(dsn, paths):
    with psycopg.connect(dsn) as con:
        cur = con.cursor()
        for path in paths:
            uri = re.sub(r"(\.completed|\.mARkdown)$", "", path.rsplit("/", 1)[-1])
            cur.execute("delete from takhrij.corpus_books where uri=%s", (uri,))
            book_id = None
            n = 0
            for seq, (r, m) in enumerate(records(path)):
                if book_id is None:
                    died = m.get("AuthorDIED") or ""
                    cur.execute("""insert into takhrij.corpus_books(uri,title,author,author_death,editor,publisher,edition_no)
                        values (%s,%s,%s,%s,%s,%s,%s) returning id""",
                        (uri, m.get("BookTITLE"), m.get("AuthorNAME"), int(died) if died.isdigit() else None,
                         m.get("EdEDITOR"), m.get("EdPUBLISHER"), m.get("EdNUMBER")))
                    book_id = cur.fetchone()[0]
                cur.execute("""insert into takhrij.corpus_records(book_id,seq,hadith_no,volume,page,raw,norm)
                    values (%s,%s,%s,%s,%s,%s,%s) returning id""",
                    (book_id, seq, r["no"], r["vol"], r["page"], r["raw"], r["norm"]))
                rid = cur.fetchone()[0]
                rows = []
                for i, (s, hint) in enumerate(r["segments"]):
                    chain, matn = chain_and_matn(s, hint)
                    isnad = s[: len(s) - len(matn)] if matn else s
                    rows.append((rid, i, s, isnad, matn, json.dumps([{"phrase": p, "name": nm} for p, nm in chain], ensure_ascii=False)))
                cur.executemany("insert into takhrij.corpus_segments(record_id,seq,norm,isnad,matn,chain) values (%s,%s,%s,%s,%s,%s)", rows)
                n += 1
            con.commit()
            print(uri, n, "حديثًا")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
