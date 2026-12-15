import os, sqlite3, json, pathlib, html, sys
root = pathlib.Path(__file__).resolve().parent
dbfile = pathlib.Path(os.environ['LOCALAPPDATA'])/'NetEase/CloudMusic/Library/webdb.dat'
db = sqlite3.connect(dbfile.as_uri()+'?mode=ro', uri=True)
pid, artist = sys.argv[1:3]
assert pid.isdigit() and artist.isdigit()
row = db.execute("select jsonStr from playlistTrackIds where id=?", (pid,)).fetchone()
if not row:
    raise SystemExit("Open the playlist in NetEase first")
tracks = json.loads(row[0])['trackIds']
items = {}
missing = 0
for track in tracks:
    tid = str(track['id'])
    assert tid.isdigit()
    row = db.execute("select jsonStr from dbTrack where id=?", (tid,)).fetchone()
    if not row:
        missing += 1
        continue
    song = json.loads(row[0])
    for a in song['artists']:
        if str(a['id']) == artist:
            name = html.escape(a['name'])
            items[tid] = (html.escape(song['name']),html.escape(' / '.join(x['name'] for x in song['artists'])),html.escape(song['album']['name']))
db.close()
if not items:
    raise SystemExit("No matches")
page = """<!doctype html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>
body{background:#ffffff;color:#22232a;font:16px/1.7 "Microsoft YaHei",sans-serif;max-width:820px;margin:5vh auto;padding:0 5%}h1{font-size:40px;margin:5px 0}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}li{padding:12px;border-bottom:1px solid #ededf0}li::marker,small{color:#666975}small{display:block}header{border-top:5px solid #e32235;padding-top:22px}</style>"""
page += f'<title>{name} · 听序</title><header>听序　 /　网易云音乐<h1>{name}</h1>共 {len(items)} 首　·　<a href="https://music.163.com/#/playlist?id={pid}">来源歌单</a> {len(tracks)} 首　·　缺失详情 {missing} 首</header><ol>'
for tid,(title, singers, album) in items.items():
    page += f'<li><a href="https://music.163.com/#/song?id={tid}" target="_blank" rel="noopener">{title}</a><small>{singers}　·　{album}</small></li>'
out = root/'local'
out.mkdir(exist_ok=True)
(out/f'{pid}-{artist}.html').write_text(page+'</ol></html>',encoding='utf-8')
print(len(items),missing)
