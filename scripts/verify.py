"""Check numeric identities, artifacts, accessibility hooks and release boundaries."""
import csv
import hashlib
from html.parser import HTMLParser
import json
import re
import struct
from urllib.parse import urlsplit

from records import SYSTEMS, SCORES, PROJECTS, RESULTS, validate
from build import OUT, FILM, render_html
import language
import study
import inventory
from intervals import summarize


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
    assert len(archive)==7
    assert not list(OUT.rglob("additional*"))
    assert all(text.encode("utf-8")== (OUT/"data"/name).read_bytes() for name,text in archive.items())
    def rows(file):
        with (OUT / "data" / file).open(newline="", encoding="utf-8") as f:
            return list(csv.reader(f))[1:]
    board = rows("leaderboard.csv")
    pairs = rows("projects.csv")
    tasks = rows("checkpoints.csv")
    assert (len(board),len(pairs),len(tasks)) == (9,99,1404)
    assert rows("leaderboard.zh.csv") == board
    for stem, originals in (("projects",pairs),("checkpoints",tasks)):
        translated = rows(stem+".zh.csv")
        assert len(translated) == len(originals)
        for zh, en in zip(translated, originals):
            case = language.ZH_CASES[en[0]]
            assert zh == [en[0], case["domain"], case["title"], *en[3:]]
    order = sorted(range(len(SYSTEMS)), key=lambda i: (
        sum(r["final"][i] >= 75 for r in SCORES.values()), SYSTEMS[i]["final"]), reverse=True)
    for a, i in zip(board, order):
        s = SYSTEMS[i]
        assert a[:2] == [s["name"],s["harness"]]
        assert a[2:] == [f'{100*s["projectsPassed"]/11:.1f}',str(s["projectsPassed"]),f'{s["final"]:.2f}',
                        f'{100*s["tasksPassed"]/156:.1f}',str(s["tasksPassed"]),f'{s["process"]:.2f}',
                        f'{s["hours"]:.2f}',f'{s["tokens"]:.1f}']
        for p in PROJECTS:
            r = SCORES[p["id"]]
            subset = [q for q in pairs if q[0] == p["id"] and q[4:6] == a[:2]]
            seq = r["checkpoints"][i]
            n = sum(value >= 90 for value in seq)
            assert len(subset)==1 and subset[0][1:4]==[p["domain"],p["title"],str(len(seq))]
            assert subset[0][6:] == [f'{r["final"][i]:.2f}', f'{r["process"][i]:.2f}',
                str(int(r["final"][i]>=75)), str(n), f'{100*n/len(seq):.1f}', f'{r["hours"][i]:.2f}', f'{r["tokens"][i]:.1f}']
            stages = [q for q in tasks if q[0]==p["id"] and q[3:5]==a[:2]]
            assert [q[-1] for q in stages] == [f"{value:.2f}" for value in seq]
            assert [q[5] for q in stages]==[f"T{n+1:02d}" for n in range(len(seq))]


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
    assert 'id="current-board"' in html and 'id="additional-board"' not in html
    board = html.split('id="leaderboard"', 1)[1].split("</section>", 1)[0]
    assert all(token not in board for token in ("<time", RESULTS["edition"], language.COPY["editionDate"][int(zh)]))
    assert language.COPY["editionScope"][int(zh)] in board
    assert 'data-rank="0" aria-pressed="true"' in board and 'data-rank="1" aria-pressed="false"' in board
    assert '<th scope="col" class="ordered" aria-sort="descending">' + language.COPY["projectRate"][int(zh)] in board
    assert re.findall(r'<td class="rank"><b>(\d+)</b>', board) == ['1','2','2','4','4','6','6','6','6']
    assert board.count('<td class="ordered"><span class="rate">') == len(SYSTEMS)
    assert html.count('class="paper-section"')==5
    assert html.count('data-tab=')==4 and 'data-tab="distribution"' in html
    for stem in ("leaderboard", "projects", "checkpoints"):
        path = f"data/{stem}{'.zh' if zh else ''}.csv"
        digest = hashlib.sha256((OUT/path).read_bytes()).hexdigest()[:12]
        assert board.count(path+'?v='+digest) == 1
        if stem == "projects":
            assert html.split('id="resources"', 1)[1].count(path+'?v='+digest) == 1
    film_name = f'assets/film/DeliverBench{suffix}.mp4'
    digest=hashlib.sha256((OUT/film_name).read_bytes()).hexdigest()[:12]
    assert html.count(film_name+'?v='+digest)==4
    for k in ("confidence","protocolNote","leaders","fileIntro","fileCounts","fileMethod","feedbackScope","passLede","dimensionCounts"):
        assert language.COPY[k][int(zh)] in html,k
    for i,s in enumerate(SYSTEMS):
        for p in PROJECTS:
            val=SCORES[p["id"]]["final"][i]
            target=f'#cases?project={p["id"]}&amp;agent={s["id"]}'
            assert target in html
            assert f'data-project="{p["id"]}" data-value="{val:.2f}"' in html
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
    assert all(v in html for v in ('69.79','36.4%','6,627','8,066','6,260','156','1,404'))
    content = html.split('id="materials"',1)[1].split('id="construction"',1)[0]
    assert all(v in content for v in ('6,627','400','24','22'))
    construction = html.split('id="construction"',1)[1].split('id="input-batches"',1)[0]
    assert construction.count('<li>') == 5 and construction.count('class="review-check"') == 4
    assert 'id="expert-review"' in construction and 'id="unit-toggle"' not in html
    for key in ("constructionIntro","reviewFidelityText","reviewAvailableText","reviewAlignmentText","reviewEvidenceText"):
        assert language.COPY[key][int(zh)] in construction
    file_caption = next(row[2+int(zh)] for row in FILM["captions"] if row[0] == 26)
    assert '6,627' in file_caption and '22' in file_caption
    assert 'id="file-timeline" href="#input-batches"' in content
    assert html.count('class="file-row file-format"') == len(inventory.totals("inputs"))
    assert html.count('data-link="motivation"')==2
    assert language.COPY["workflow"][int(zh)] in html
    assert 'class="edition"' not in html
    assert html.count('data-topic=') == 16
    assert 'data-topic="project-flow" href="#project-flow"' in html
    flow = html.split('id="project-flow"', 1)[1].split('id="revision"', 1)[0]
    counts = [p["subtasks"] for p in PROJECTS]
    assert language.COPY["flowIntro"][int(zh)].format(low=min(counts), high=max(counts)) in flow
    assert flow.count('<li>') == 3 and flow.count('class="path-package"') == 1
    assert flow.index('class="path-package"') > flow.index('</ol>')
    for k in ("flowFirstText", "flowLaterText", "flowLastText", "flowHandoff", "flowRecordText", "flowAcceptanceText"):
        assert language.COPY[k][int(zh)] in flow
    assert 'data-topic="feedback" href="#feedback"' in html
    assert html.count('class="exchange-result"') == 6
    assert html.count('name="exchange"') == 3
    for key in ('ask', 'request', 'review'):
        assert html.count(f'name="exchange-{key}"') == 2
        assert f'{key}First-answer' in html and f'{key}Second-answer' in html
    assert '47' in language.COPY['feedbackScope'][int(zh)]
    assert html.count('data-batch=') == len(PROJECTS)
    assert html.count('class="outcome-cell') == len(PROJECTS)*len(SYSTEMS)
    assert html.count('class="outcome-cell passed"') == sum(s["projectsPassed"] for s in SYSTEMS)
    assert html.count('class="tool-view"') == 4
    assert all(x in html for x in ('1,396','1,806','3,327','93.81%','92.67%','15,363'))
    description = language.COPY['stabilityIntro'][int(zh)]
    assert description in html
    assert all(x in description for x in ('T07','T10','T11','96.67','83.33'))
    assert html.count('class="stability-bars"') == 2
    assert all(v in language.COPY['dimensionCounts'][int(zh)] for v in ['565','456','270','267','248'])
    assert all(v in language.COPY['qualityBridge'][int(zh)] for v in [f'{SCORES[p]["final"][0]:.2f}' for p in ('P07','P11')])
    assert all(f'{s["hours"]:.2f}' in language.COPY['costText'][int(zh)] for s in SYSTEMS[:2])
    assert '10.1%' in language.COPY['passLede'][int(zh)]
    assert 'Final' in language.COPY['traceNote'][int(zh)] and language.COPY['traceNote'][int(zh)] in html
    assert f'max="{PROJECTS[0]["subtasks"]+1}" step="1" value="{PROJECTS[0]["subtasks"]+1}"' in html
    footer = html.split('<footer class="site-footer">',1)[1].split('</footer>',1)[0]
    assert re.findall(r'<a [^>]*href="([^"]*)"',footer) == ['https://humanlaya.com/', '#top']
    assert all(s["name"] in html for s in SYSTEMS)
    assert html.count('class="file-family"') == len(inventory.CATEGORIES)
    assert 'data-topic="materials"' in html and 'id="file-scope"' in html
    assert not any(term in html for term in ('gap-chart','point-select','data-plot=','scatterCaption'))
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
    assert json.loads(doc.payload)=={"results":results,"projects":projects,"film":film,"materials":inventory.FILES}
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
    print(f"Verified {lang}, {doc.images} images, {len(doc.links)} links and references, 9 systems, 99 outcomes, 1,404 checkpoints, MP4 and two subtitle tracks.")
    print("Page SHA-256", hashlib.sha256(html.encode()).hexdigest())


def main():
    validate()
    study.validate()
    inventory.validate()
    check_csv()
    uncertainty = summarize()
    for endpoint in uncertainty['leaders']['ci95']:
        assert all(f'{endpoint:.2f}'.replace('-','−') in line for line in language.COPY['confidence'])
    assert all(f"{uncertainty['leaders']['mean']:.2f}" in line for line in language.COPY['confidence'])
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
                      "69 of 77","69/77","69 out of 77","93.31%","additional.csv","additional.zh.csv",
                      "additional-board","59 of 77","1,050 scores","seven agent systems","七套智能体系统",
                      "plan_d99","trial_","local_supplement","verified_receipt","eyJhbGci"]), f


if __name__=="__main__":
    main()
