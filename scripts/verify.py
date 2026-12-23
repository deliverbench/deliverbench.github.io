"""Check numeric identities, artifacts, accessibility hooks and release boundaries."""
import csv
import hashlib
from html.parser import HTMLParser
import json
import re
import struct
from urllib.parse import urlsplit

from records import SYSTEMS, SCORES, PROJECTS, RESULTS, ADDITIONAL, additional_name, validate
from build import OUT, FILM, render_html
import language
import study


class Site(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.links = []
        self.refs = []
        self.images = 0
        self.h1 = 0
        self.on_data = False
        self.payload = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            assert a["id"] not in self.ids, "Duplicate: "+a["id"]
            self.ids.add(a["id"])
        for name in ("href", "src", "poster"):
            if a.get(name):
                self.links.append(a[name])
        for name in ("aria-controls", "aria-labelledby", "aria-describedby", "for"):
            self.refs += a.get(name, "").split()
        if tag == "img":
            assert all(k in a for k in ("alt","width","height"))
            self.images += 1
        if tag == "h1":
            self.h1 += 1
        if tag == "script" and a.get("id") == "research-data":
            self.on_data = True
        if a.get("target") == "_blank":
            assert "noopener" in a.get("rel","")
        if tag == "a":
            assert a.get("href") or a.get("id") == "case-files"

    def handle_data(self, text):
        if self.on_data:
            self.payload += text

    def handle_endtag(self, tag):
        if tag == "script":
            self.on_data = False


def local(link, ids):
    parts = urlsplit(link)
    if parts.scheme in {"https", "data"}:
        return
    assert not parts.netloc and not parts.scheme, link
    if parts.fragment:
        assert parts.fragment.split("?")[0] in ids, link
    if parts.path:
        p = (OUT / parts.path).resolve()
        assert OUT in p.parents and p.is_file(), link


def check_csv():
    script=(OUT/"data/downloads.js").read_text(encoding="utf-8")
    archive=json.loads(script.removeprefix("document.currentScript.deliver(").removesuffix(");\n"))
    assert len(archive)==9
    assert all(text.encode("utf-8")== (OUT/"data"/name).read_bytes() for name,text in archive.items())
    def rows(file):
        with (OUT / "data" / file).open(newline="", encoding="utf-8") as f:
            return list(csv.reader(f))[1:]
    board = rows("leaderboard.csv")
    pairs = rows("projects.csv")
    tasks = rows("checkpoints.csv")
    assert (len(board),len(pairs),len(tasks)) == (7,77,1050)
    assert rows("leaderboard.zh.csv") == board
    for zh in (False, True):
        extra=rows("additional.zh.csv" if zh else "additional.csv")
        assert extra==[[additional_name(s,zh),s["harness"],s["meanPercent"],str(s["completed"])]
                       for s in ADDITIONAL["systems"]]
    for stem, originals in (("projects",pairs),("checkpoints",tasks)):
        translated = rows(stem+".zh.csv")
        assert len(translated) == len(originals)
        for zh, en in zip(translated, originals):
            case = language.ZH_CASES[en[0]]
            assert zh == [en[0], case["domain"], case["title"], *en[3:]]
    for i,s in enumerate(SYSTEMS):
        a = board[i]
        assert a[:2] == [s["name"],s["harness"]]
        assert list(map(float,a[2:])) == [
            s["final"], s["process"], s["projectsPassed"], s["tasksPassed"],
            s["hours"], s["tokens"], *s["dimensions"], *s["targets"],
            round(100*s["projectsPassed"]/len(PROJECTS),1),
            round(100*s["tasksPassed"]/sum(p["subtasks"] for p in PROJECTS),1)]
        assert abs(s["process"]-s["final"]-s["gap"])<.01001
        for p in PROJECTS:
            r = SCORES[p["id"]]
            subset = [q for q in pairs if q[0] == p["id"] and q[4:6] == a[:2]]
            assert len(subset)==1 and list(map(float,subset[0][-2:])) == [r["final"][i], r["process"][i]]
            stages = [q for q in tasks if q[0]==p["id"] and q[3:5]==a[:2]]
            assert list(map(lambda x:float(x[-1]),stages))==r["checkpoints"][i]
            assert [q[5] for q in stages]==[f"T{n+1:02d}" for n in range(p["subtasks"])]


def check_film(suffix):
    data=(OUT/f"assets/film/DeliverBench{suffix}.mp4").read_bytes()
    assert (OUT/f"assets/film/poster{suffix}.webp").read_bytes()[8:12]==b"WEBP"
    assert b'ftyp' in data[:20] and b'avc1' in data and b'mp4a' in data
    assert data.index(b'moov') < data.index(b'mdat')
    pos=data.index(b'mvhd')+4
    assert data[pos]==0
    rate,duration=struct.unpack_from('>II',data,pos+12)
    assert duration/rate==FILM["duration"]==84
    assert [x[0] for x in FILM["chapters"]]==[0,8,16,26,38,50,62,72,80]
    assert all(a[1]<=b[0] for a,b in zip(FILM["captions"],FILM["captions"][1:]))
    assert all(0<=x[0]<x[1]<=84 and x[2] and x[3] for x in FILM["captions"])
    for lang in ["en","zh"]:
        assert (OUT/f"assets/film/{lang}.vtt").read_text().count("-->")==len(FILM["captions"])


def check_page(zh):
    name, suffix, lang = ("zh.html", "-zh", "zh-CN") if zh else ("index.html", "", "en")
    check_film(suffix)
    html = (OUT/name).read_text(encoding="utf-8")
    css = (OUT/"styles.css").read_text(encoding="utf-8")
    assert html == render_html(zh)
    assert '<html lang="'+lang+'"' in html
    assert html.count('class="language"') == 1
    assert html.count('role="tab"')==html.count('role="tabpanel"')==2
    extra = html.split('id="additional-board"',1)[1].split('</section>',1)[0]
    assert extra.count('data-mean=')==len(ADDITIONAL["systems"])
    assert all(x not in extra for x in ('class="rate"', 'project pass rate', '≥ 75', '≥ 90', 'process score', '过程得分', '项目通过率'))
    for row in ADDITIONAL["systems"]:
        assert additional_name(row,zh) in extra and row["meanPercent"]+"%" in extra
    assert html.index('class="hero-paper"') < html.index('<h1 ')
    assert html.count('href="https://arxiv.org/abs/2611.03412"') == 3
    assert html.count('assets/film/DeliverBench'+suffix+'.mp4') == 4
    assert '<link rel="alternate" hreflang="zh-CN"' in html
    assert '<link rel="alternate" hreflang="en"' in html
    assert html.index('data-rank="0"') < html.index('data-rank="1"')
    header = html.split("<thead>",1)[1].split("</thead>",1)[0]
    labels = ["projectRate","finalScore","subtaskRate","processScore"]
    order = [header.index(language.COPY[key][int(zh)]) for key in labels]
    assert order == sorted(order)
    assert ('59 个' if zh else '59 of 77') in html
    assert '11.86' in html and '64.96' in html
    assert html.count('data-link="motivation"')==2
    assert language.COPY["workflow"][int(zh)] in html
    assert 'class="edition"' not in html
    assert html.count('data-topic=') == 15
    assert 'data-topic="feedback" href="#feedback"' in html
    assert html.count('class="exchange-result"') == 6
    assert html.count('name="exchange"') == 3
    for key in ('ask', 'request', 'review'):
        assert html.count(f'name="exchange-{key}"') == 2
        assert f'{key}First-answer' in html and f'{key}Second-answer' in html
    assert ('8 个项目中设置了 47 个反馈事件' if zh else '47 feedback events across 8 projects') in html
    assert html.count('data-batch=') == len(PROJECTS)
    assert html.count('class="outcome-cell') == len(PROJECTS)*len(SYSTEMS)
    assert html.count('class="outcome-cell passed"') == sum(s["projectsPassed"] for s in SYSTEMS)
    assert html.count('class="tool-view"') == 4
    assert all(x in html for x in ('1,155','1,608','3,327','93.81%','92.67%','15,363','14.93'))
    description = language.COPY['stabilityIntro'][int(zh)]
    assert description in html
    assert all(x in description for x in ('T02','T09','T10','62 ','24.29','82.20'))
    assert html.count('class="stability-bars"') == 2
    assert html.count('data-harness=') == len(study.VIEWS)
    assert all(x not in (OUT/'app.js').read_text() for x in ('100 at T02 and T10','T02 和 T10 都拿到 100'))
    for asset in ('app.js','styles.css'):
        digest=hashlib.sha256((OUT/asset).read_bytes()).hexdigest()[:12]
        assert f'{asset}?v={digest}' in html
    doc = Site()
    doc.feed(html)
    assert doc.h1==1 and doc.images>=10
    assert all(x in doc.ids for x in doc.refs)
    results,projects,film = language.content(FILM, zh)
    assert json.loads(doc.payload)=={"results":results,"projects":projects,"film":film}
    assert results["systems"]==SYSTEMS and results["scores"]==SCORES
    assert [p.get("files") for p in projects]==[p.get("files") for p in PROJECTS]
    assert [t for t,_ in film["chapters"]]==[t for t,_ in FILM["chapters"]]
    for a in doc.links + re.findall(r'url\([\'"]?([^\'"\)]+)',css):
        local(a,doc.ids)
    assert {"top","results","leaderboard","motivation","benchmark","projects","construction",
            "evaluation","findings","cases","resources","film"} <= doc.ids
    for s in SYSTEMS:
        assert (OUT/"assets/models"/s["logo"]).is_file()
    assert (OUT/f"assets/social-preview{suffix}.png").read_bytes()[16:24]==struct.pack(">II",1200,630)
    for s in SYSTEMS:
        for field,key in [('tasksPassed','subtasks'),('projectsPassed','projects')]:
            n,total=s[field],RESULTS[key]
            assert f'<span class="rate">{100*n/total:.1f}%</span><small class="count">{n}/{total}</small>' in html
    print(f"Verified {lang}, {doc.images} images, {len(doc.links)} links and references, 7 systems, 77 outcomes, 1,050 checkpoints, MP4 and two subtitle tracks.")
    print("Page SHA-256", hashlib.sha256(html.encode()).hexdigest())


def main():
    validate()
    study.validate()
    check_csv()
    for zh in (False, True):
        check_page(zh)
    assert all(len(m)==2 and all(m) for m in language.COPY.values())
    assert (OUT/"sitemap.xml").read_text().count("<loc>")==2
    for f in OUT.rglob("*"):
        if not f.is_file():
            continue
        assert f.name==".nojekyll" or f.suffix in {".html",".css",".js",".png",".webp",".woff2",".txt",
                                                      ".svg",".xml",".csv",".bib",".mp4",".vtt"}, f
        if f.suffix in {".js",".html",".css",".csv",".bib",".xml",".vtt",".svg"}:
            s=f.read_text(encoding="utf-8")
            assert not any(p in s for p in ["feishu.cn","overleaf.com","/Users/","file:///",
                      "localhost","127.0.0.1","BEGIN PRIVATE","@@","PROVISIONAL","Project Mars",
                      "69 of 77","69/77","69 out of 77","93.31%"]), f


if __name__=="__main__":
    main()
