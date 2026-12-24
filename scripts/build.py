"""Build a portable microsite from reviewed inputs with the Python standard library."""
import hashlib
import json
from html import escape
import re
import shutil
from statistics import mean

import parts
import language
import study
from records import ROOT, PROJECTS, SYSTEMS, RESULTS, DATA, URL, BIB, export_csv, validate

SRC = ROOT / "src"
OUT = ROOT / "dist"
FILM = json.loads((DATA / "film.json").read_text(encoding="utf-8"))
BUNDLES = {
    "styles.css": ["base.css", "leaderboard.css", "story.css", "findings.css", "cases.css", "mobile.css", "language.css", "study.css"],
    "app.js": ["app.js", "leaderboard.js", "motion.js", "findings.js", "cases.js", "study.js", "language.js"],
}


def bundle(filename):
    contents = "\n\n".join((SRC/name).read_text(encoding="utf-8") for name in BUNDLES[filename])
    if filename == "app.js":
        contents = "(() => {\n'use strict';\n" + contents + "\n})();\n"
    return contents


def versioned(filename):
    digest = hashlib.sha256(bundle(filename).encode("utf-8")).hexdigest()[:12]
    return f"{filename}?v={digest}"


def deltas():
    rows = []
    for s in SYSTEMS:
        lo, hi = s["final"], s["process"]
        rows.append(f"""<div class="dumb-row"><span>{escape(s['name'])}</span>
          <div class="scale" style="--lo:{lo}%;--hi:{hi}%">
            <i></i><b class="point-final">{lo:.2f}</b><b class="point-process">{hi:.2f}</b>
          </div>
          <span class="gap-val">−{s["gap"]:.2f}</span></div>""")
    rows.append('<div class="dumb-row ruler"><span></span><div><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div><span>@@t:axisChange@@</span></div>')
    return ''.join(rows)


def outcome_bands(zh):
    values = [v for p in RESULTS["scores"].values() for v in p["final"]]
    bands = [(0, 40), (40, 50), (50, 60), (60, 75), (75, 101)]
    counts = [sum(lo <= v < hi for v in values) for lo,hi in bands]
    labels = ["< 40", "40 – < 50", "50 – < 60", "60 – < 75", "≥ 75"]
    assert len(values) == sum(counts) == 99 and counts[-1] == 10
    return ''.join(f'<div><span>{escape(label)}</span><span class="qbar"><i style="width:{n/max(counts)*100:.2f}%"></i></span>'
                   f'<b>{n}</b></div>' for label,n in zip(labels,counts))


def costs(zh):
    unit = "小时" if zh else "h"
    scale = max(s["hours"] for s in SYSTEMS[:2])
    return ''.join(
        f'<div>{parts.system_name(s)}<div class="cost-bar"><i style="width:{s["hours"]/scale*100:.1f}%"></i></div>'
        f'<span>{s["hours"]:.2f} {unit}</span></div>' for s in SYSTEMS[:2]
    )


def render_html(zh=False):
    results, projects, film = language.content(FILM, zh)
    json_payload = json.dumps({"results": results, "projects": projects, "film": film}, ensure_ascii=False, separators=(",", ":"))
    fragments = {
        "LANG": "zh-CN" if zh else "en", "LOCALE": "zh_CN" if zh else "en_US",
        "OTHERLOCALE": "en_US" if zh else "zh_CN", "LANGUAGE": language.switch(zh),
        "CANONICAL": URL + ("zh.html" if zh else ""), "SUFFIX": "-zh" if zh else "",
        "CSV": ".zh" if zh else "", "CAPTION": " selected" if zh else "",
        "SCRIPT": versioned("app.js"), "STYLE": versioned("styles.css"),
        "SPRITE": parts.svg_sprite(), "NAV": parts.nav(), "RAIL": parts.nav(True),
        "HERO": parts.hero(), "URL": URL, "ROWS": parts.rows(), "WORKBENCH": parts.workbench(),
        "DELEGATION": (SRC / "delegation.html").read_text(encoding="utf-8"),
        "RELEASES": study.release_map(projects, zh), "THRESHOLD": study.threshold_map(projects, zh),
        "FEEDBACK": study.feedback_examples(),
        "STABILITY": study.stability(zh),
        "HARNESSES": study.harness_chart(), "OPENPROJECTS": study.open_projects(projects),
        "PROJECTS": parts.project_options(projects), "SYSTEMS": parts.system_options(),
        "PAIRS": ''.join(f'<option value="{p["id"]}-{j}">{p["id"]} · {escape(s["name"])}</option>'
                         for p in PROJECTS for j,s in enumerate(SYSTEMS)),
        "CHAPTERS": parts.chapters(film), "TRANSCRIPT": ('' if zh else ' ').join(escape(f[2+int(zh)]) for f in film["captions"]),
        "BIB": escape(BIB.rstrip()),
        "GAPS": deltas(), "QUALITY": outcome_bands(zh), "COSTS": costs(zh), "FALLBACK": parts.fallback_cases(projects),
    }
    template = (SRC / "index.template.html").read_text(encoding="utf-8")
    source = re.sub(r"@@(?!DATA@@)([A-Z]+)@@", lambda m: fragments[m[1]], template)
    source = re.sub(r"@@i:([a-z-]+)@@", lambda m: parts.icon(m[1]), source)
    source = language.localize(source, zh).replace("@@DATA@@", json_payload.replace("<", "\\u003c"))
    # Version data and videos too, so a cached download cannot belong to another ranking.
    def version_match(m):
        path = m[1]
        return path + "?v=" + hashlib.sha256((ROOT / path).read_bytes()).hexdigest()[:12] if path.endswith(".mp4") else path + "?v=" + RESULTS["edition"]
    source = re.sub(r'(?<=")(assets/film/DeliverBench(?:-zh)?\.mp4|data/[a-z.]+\.csv)(?=")',version_match,source)
    assert "@@" not in source
    return source


def build():
    validate()
    study.validate()
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    export_csv(OUT / "data")
    language.translate_csv(OUT / "data")
    # A file: page cannot fetch its sibling CSVs in every engine. Supply the
    # exact local bytes in a script that is never loaded by the hosted site.
    downloads = {f.name: f.read_bytes().decode("utf-8") for f in sorted((OUT/"data").iterdir())
                 if f.suffix in {".csv", ".bib"}}
    (OUT/"data/downloads.js").write_text(
        "document.currentScript.deliver(" + json.dumps(downloads, ensure_ascii=False) + ");\n",
        encoding="utf-8")
    shutil.copytree(ROOT / "assets", OUT / "assets", ignore=shutil.ignore_patterns(".*","sources.json","kimi.png","glm-rgba.png","gemini-rgba.png"))
    for i, lang in enumerate(["en", "zh"], 2):
        (OUT / f"assets/film/{lang}.vtt").write_text(parts.captions(FILM,i), encoding="utf-8")
    (OUT/"index.html").write_text(render_html(), encoding="utf-8")
    (OUT/"zh.html").write_text(render_html(True), encoding="utf-8")
    for filename in BUNDLES:
        (OUT/filename).write_text(bundle(filename), encoding="utf-8")
    (OUT/".nojekyll").touch()
    (OUT/"robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {URL}sitemap.xml\n")
    (OUT/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                    f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{URL}</loc></url><url><loc>{URL}zh.html</loc></url></urlset>\n')
    print(f"Built {OUT}")


if __name__ == "__main__":
    build()
