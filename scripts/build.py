"""Build a portable microsite from reviewed inputs with the Python standard library."""
import hashlib
import json
from html import escape
import re
import shutil
from statistics import mean

import parts
from records import ROOT, PROJECTS, SYSTEMS, RESULTS, DATA, URL, BIB, export_csv, validate

SRC = ROOT / "src"
OUT = ROOT / "dist"
FILM = json.loads((DATA / "film.json").read_text(encoding="utf-8"))
BUNDLES = {
    "styles.css": ["base.css", "leaderboard.css", "story.css", "findings.css", "cases.css", "mobile.css"],
    "app.js": ["app.js", "leaderboard.js", "motion.js", "findings.js", "cases.js"],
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
    rows.append('<div class="dumb-row ruler"><span></span><div><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div><span>Change</span></div>')
    return ''.join(rows)


def quality():
    scores = [mean(col) for col in zip(*(s["dimensions"] for s in SYSTEMS))]
    values = sorted(zip(RESULTS["quality"], scores), key=lambda pair: -pair[1])
    return ''.join(f'<div><span>{key}</span><span class="qbar"><i style="width:{n:.1f}%"></i></span><b>{n:.1f}</b></div>' for key,n in values)


def costs():
    return ''.join(
        f'<div>{parts.system_name(s)}<div class="cost-bar"><i style="width:{s["hours"]/11*100:.1f}%"></i></div>'
        f'<span>{s["hours"]:.2f} h <small>· {s["tokens"]:.1f}M tokens</small></span></div>'
        for s in SYSTEMS[:2]
    )


def render_html():
    json_payload = json.dumps({"results": RESULTS, "projects": PROJECTS, "film": FILM}, ensure_ascii=False, separators=(",", ":"))
    fragments = {
        "SCRIPT": versioned("app.js"), "STYLE": versioned("styles.css"),
        "SPRITE": parts.svg_sprite(), "NAV": parts.nav(), "RAIL": parts.nav(True),
        "HERO": parts.hero(), "URL": URL, "ROWS": parts.rows(), "WORKBENCH": parts.workbench(),
        "PROJECTS": parts.project_options(), "SYSTEMS": parts.system_options(),
        "PAIRS": ''.join(f'<option value="{p["id"]}-{j}">{p["id"]} · {escape(s["name"])}</option>'
                         for p in PROJECTS for j,s in enumerate(SYSTEMS)),
        "INPUTS": '<i></i>'*(RESULTS["inputs"]-RESULTS["laterInputs"])+'<i class="later"></i>'*RESULTS["laterInputs"],
        "CHAPTERS": parts.chapters(FILM), "TRANSCRIPT": ' '.join(escape(f[2]) for f in FILM["captions"]),
        "DATA": json_payload.replace("<", "\\u003c"), "BIB": escape(BIB.rstrip()),
        "GAPS": deltas(), "QUALITY": quality(), "COSTS": costs(), "FALLBACK": parts.fallback_cases(),
    }
    template = (SRC / "index.template.html").read_text(encoding="utf-8")
    source = re.sub(r"@@([A-Z]+)@@", lambda m: fragments[m[1]], template)
    source = re.sub(r"@@i:([a-z-]+)@@", lambda m: parts.icon(m[1]), source)
    assert "@@" not in source
    return source


def build():
    validate()
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    export_csv(OUT / "data")
    shutil.copytree(ROOT / "assets", OUT / "assets", ignore=shutil.ignore_patterns(".*","sources.json","kimi.png","glm-rgba.png"))
    for i, lang in enumerate(["en", "zh"], 2):
        (OUT / f"assets/film/{lang}.vtt").write_text(parts.captions(FILM,i), encoding="utf-8")
    (OUT/"index.html").write_text(render_html(), encoding="utf-8")
    for filename in BUNDLES:
        (OUT/filename).write_text(bundle(filename), encoding="utf-8")
    (OUT/".nojekyll").touch()
    (OUT/"robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {URL}sitemap.xml\n")
    (OUT/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                    f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{URL}</loc></url></urlset>\n')
    print(f"Built {OUT}")


if __name__ == "__main__":
    build()
