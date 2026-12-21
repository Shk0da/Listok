import re, sqlite3, tempfile, pathlib
source=pathlib.Path('src/ru/listok/daily/Store.java').read_text()
schema=re.findall(r'db\.execSQL\("([^"]+)"\)',source)
pending=re.search(r'rawQuery\("(SELECT COUNT[^"]+)"',source)[1]
prefix,archive,active=re.findall(r'"([^"]+)"',source.split('String sql = ')[1].split(';')[0])
assert len(schema)==2
with tempfile.TemporaryDirectory() as folder:
    db=pathlib.Path(folder)/"listok.db"
    conn=sqlite3.connect(db)
    for q in schema: conn.execute(q)
    conn.executemany("INSERT INTO task(title,completed) VALUES(?,?)",[
        ('Новая задача 📝',None),("Поездка на дачу","2026-12-21"),("Купить молоко","2026-12-19")])
    conn.commit()
    conn.close()
    conn=sqlite3.connect(db)
    def query(part,day):
        return [r[0] for r in conn.execute(prefix+part,(day,))]
    assert query(active,"2026-12-21")==[1,2]
    assert query(archive,"2026-12-21")==[3]
    assert query(active,"2026-12-22")==[1]
    assert query(archive,"2026-12-22")==[2,3]
    assert conn.execute(pending).fetchone()==(1,)
    conn.execute("UPDATE task SET completed='2026-12-22' WHERE id=1")
    assert conn.execute(pending).fetchone()==(0,)
    conn.execute("UPDATE task SET completed=NULL WHERE id=2")
    assert conn.execute(pending).fetchone()==(1,)
    assert query(active,"2026-12-23")==[2]
    assert query(archive,"2026-12-23")==[1,3]
    assert conn.execute("SELECT title FROM task WHERE id=1").fetchone()==("Новая задача 📝",)
    conn.close()
print("PASS 10 SQLite checks")
