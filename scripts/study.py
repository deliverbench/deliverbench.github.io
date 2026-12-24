"""Keep the current project scores separate from the paper's controlled harness experiment."""
import json
from html import escape
from statistics import mean

from records import DATA, PROJECTS, SYSTEMS, SCORES, RESULTS

STUDY = json.loads((DATA / "study.json").read_text(encoding="utf-8"))
RELEASES = STUDY["releases"]  # Count each file in its first eligible batch.
HARNESS = STUDY["harness"]
PAPER_SYSTEMS = STUDY["paperSystems"]
VIEWS = ("mean", "P02", "P08", "P10")
NATIVE = {"kimi": "Kimi CLI", "qwen": "Qwen Code", "gemini": "Gemini CLI"}


def validate():
    assert list(RELEASES) == [p["id"] for p in PROJECTS]
    for p in PROJECTS:
        seq = RELEASES[p["id"]]
        assert sum(seq) == p["inputs"] and all(type(n) is int and n > 0 for n in seq)
        assert seq[0] == p["initialInputs"]
        assert 2 <= len(seq) - 1 <= 15
    assert sum(r[0] for r in RELEASES.values()) == RESULTS["inputs"] - RESULTS["laterInputs"]
    assert sum(sum(r[1:]) for r in RELEASES.values()) == RESULTS["laterInputs"]
    assert sum(r[0] < sum(r[1:]) for r in RELEASES.values()) == 9
    assert list(HARNESS) == list(VIEWS)
    assert len(PAPER_SYSTEMS) == 7
    for scenario,scores in HARNESS.items():
        assert list(scores) == [s["id"] for s in PAPER_SYSTEMS]
        for key,row in scores.items():
            assert len(row) == (3 if key in NATIVE else 2) and all(0 <= v <= 100 for v in row)
            if scenario == "mean":
                for i, published in enumerate(row):
                    assert abs(mean(HARNESS[p][key][i] for p in VIEWS[1:]) - published) < .011
    passes = {p:sum(score >= 75 for score in rec["final"]) for p,rec in SCORES.items()}
    assert {p:n for p,n in passes.items() if n} == {"P04":1, "P06":1, "P07":1, "P08":1, "P09":5, "P10":1}
    assert [round(x,2) for x in SCORES["P11"]["checkpoints"][0][9:11]] == [96.67,0]
    assert round(SCORES["P11"]["checkpoints"][1][10],2) == 83.33
    assert all(x<y for x,y in zip(SCORES["P09"]["process"], SCORES["P09"]["final"]))
    assert all(x>y for x,y in zip(SCORES["P11"]["process"], SCORES["P11"]["final"]))


def release_map(projects, zh):
    rows, panels, options = [], [], []
    for p in projects:
        pid, total, name = p["id"], p["inputs"], escape(p["title"])
        seq = RELEASES[pid]
        start, later = seq[0], sum(seq[1:])
        active = pid == "P04"
        options.append(f'<option value="{pid}"{" selected" if active else ""}>{pid} · {name} ({total:,})</option>')
        desc = (f"起始 {start} 份，后续 {later} 份，共 {total} 份" if zh else
                f"{start} at the start, {later} later, {total} files")
        rows.append(f'''<button data-batch="{pid}" aria-pressed="{str(active).lower()}"
                aria-controls="batch-{pid}" aria-describedby="batch-desc-{pid}">
              <span class="batch-code">{pid}</span><span class="batch-name">{name}</span>
              <span class="batch-scale" aria-hidden="true"><i style="width:{100*start/total:.4f}%"></i><i style="width:{100*later/total:.4f}%"></i></span>
              <b>{total:,}</b>@@i:chev-right@@<span class="sr" id="batch-desc-{pid}">{desc}</span></button>''')
        stops = []
        for i, n in enumerate(seq):
            label = f"{i:02d}" if i else "@@t:releaseStart@@"
            sr = (("后续第 %d 批" % i if i else "起始") + f"，{n} 份文件" if zh
                  else (f"Later batch {i}" if i else "Start") + f", {n} file" + ("s" if n != 1 else ""))
            stops.append(f'''<li><span class="sr">{sr}</span>
                <span class="batch-bar" aria-hidden="true" style="--height:{100*n/max(seq):.3f}%"><b>{n:,}</b></span>
                <small aria-hidden="true">{label}</small></li>''')
        stats = f"起始 {start:,} 份 · 后续 {len(seq)-1} 批共 {later:,} 份（{later/total:.0%}）" if zh else (
            f"{start:,} at the start · {later:,} ({later/total:.0%}) in {len(seq)-1} later batches")
        if p['onRequest']:
            n = p['onRequest']
            stats += f" · 其中 {n} 份需索取" if zh else f" · {n} on request"
        panels.append(f'''<div class="input-profile" id="batch-{pid}"{'' if active else ' hidden'}>
              <div class="profile-label"><span>{pid} · {escape(p['domain'])}</span>
              <a href="#cases?project={pid}&amp;agent=gpt" class="inline-link js-required">@@t:releaseCase@@ @@i:arrow@@</a></div>
              <h4>{name}</h4><p>{stats}</p>
              <ol class="batch-plot" aria-label="@@t:releaseSummary@@">{''.join(stops)}</ol>
              <strong>@@t:releaseChange@@</strong><p>{escape(p['change'])}</p></div>''')
    return f'''<figure class="batch-figure">
        <figcaption><b>@@t:releasesHeading@@</b>
          <span class="input-key"><span><i></i>@@t:atStart@@</span><span><i></i>@@t:later@@</span></span>
        </figcaption>
        <div class="batch-layout">
          <label class="batch-choice js-required">@@t:project@@<select id="batch-project">{''.join(options)}</select></label>
          <div class="batch-list" role="group" aria-label="@@t:releasesLabel@@">{''.join(rows)}</div>
          <div class="batch-reader" aria-live="polite" aria-atomic="true">{''.join(panels)}</div>
        </div>
        <p class="note">@@t:releasesNotes@@</p></figure>'''


def feedback_examples():
    """Paired examples use local radio groups, including for offline and script-free readers."""
    modes, examples = [], []
    for key, icon in (("ask", "message"), ("request", "files"), ("review", "review")):
        selected = " checked" if key == "ask" else ""
        modes.append(f'''<label><input type="radio" name="exchange" value="{key}"{selected}
            aria-controls="example-{key}"><span>@@i:{icon}@@ @@t:{key}Label@@</span></label>''')
        choices, replies = [], []
        for i, option in enumerate(("First", "Second")):
            name = key + option
            selected = "" if i else " checked"
            choices.append(f'''<label><input type="radio" name="exchange-{key}" value="{i}"{selected}
                aria-controls="{name}-answer"><span>@@t:{name}@@</span></label>''')
            replies.append(f'''<div class="exchange-result" id="{name}-answer">
              <div><b>@@t:{key}Role@@</b><p>@@t:{name}Reply@@</p></div>
              <div><b>@@t:exchangeUpdate@@</b><p>@@t:{name}Next@@</p></div>
            </div>''')
        examples.append(f'''<div class="exchange-example" id="example-{key}">
          <div class="exchange-pick" role="radiogroup" aria-labelledby="prompt-{key}">
            <b id="prompt-{key}">@@t:{key}Prompt@@</b>{"".join(choices)}
          </div>
          <div class="exchange-route" aria-hidden="true">
            <svg viewBox="0 0 80 100" preserveAspectRatio="none">
              <path d="M0 25C40 25 40 50 80 50"/><path d="M0 75C40 75 40 50 80 50"/>
            </svg>
          </div>
          <div class="exchange-answers" aria-live="polite" aria-atomic="true">{"".join(replies)}</div>
        </div>''')
    return f'''<figure class="exchange">
      <figcaption>@@t:exchangeCaption@@</figcaption>
      <div class="exchange-modes" role="radiogroup" aria-label="@@t:exchangeChoose@@">{"".join(modes)}</div>
      {"".join(examples)}
    </figure>'''


def threshold_map(projects, zh):
    # The same cells become one model at a time on small screens.
    header = ''.join(f'<span title="{escape(p["title"])}">{p["id"]}</span>' for p in projects)
    options, rows = [], []
    for i, s in enumerate(SYSTEMS):
        options.append(f'<option value="{s["id"]}">{escape(s["name"])}</option>')
        cells = []
        for p in projects:
            pid = p["id"]
            val = SCORES[pid]["final"][i]
            status = ("达标" if val >= 75 else "未达标") if zh else ("passed" if val >= 75 else "below threshold")
            desc = f'{pid} · {escape(p["title"])} · {escape(s["name"])} · {val:.2f} · {status}'
            cells.append(f'''<a class="outcome-cell{' passed' if val >= 75 else ''}"
                    href="#cases?project={pid}&amp;agent={s['id']}" title="{desc}"
                    data-project="{pid}" data-value="{val:.2f}">
                  <span>{pid} · {escape(p["short"])}</span><b>{val:.2f}</b>
                  <span class="sr">{pid} · {escape(p["title"])} · {escape(s["name"])} · {status}</span></a>''')
        rows.append(f'''<div class="matrix-row" data-matrix="{s["id"]}">
          <strong>{escape(s['name'])}</strong>{''.join(cells)}</div>''')
    select = f'<label class="matrix-choice">@@t:system@@ <select id="matrix-system">{"".join(options)}</select></label>'
    return f'''<figure class="threshold-map js-required">
      <figcaption><b>@@t:passMapTitle@@</b><span><i></i>@@t:passKey@@</span></figcaption>
      {select}
      <a class="skip matrix-skip" href="#matrix-end">@@t:skipScores@@</a>
      <div class="matrix">
        <div class="matrix-row matrix-heading" aria-hidden="true"><span></span>{header}</div>
        {''.join(rows)}
      </div>
      <div class="matrix-foot" id="matrix-end" tabindex="-1"><p>@@t:passHint@@</p><output id="matrix-preview" aria-live="off"></output></div>
    </figure>'''


def harness_chart():
    options, panels = [], []
    for i, key in enumerate(VIEWS):
        loc = ["Average", "Finance", "Medical", "Legal"][i]
        text = ("@@t:harnessAverage@@" if not i else f'<small>{key}</small> @@t:harness{loc}@@')
        options.append(f'''<button aria-pressed="{str(i==0).lower()}" aria-controls="tool-{key}"
                    data-harness="{key}">{text}</button>''')
        rows = []
        for s in PAPER_SYSTEMS:
            scores = HARNESS[key][s["id"]]
            common = ''.join(
                f'<td><span class="tool-meter"><i style="width:{n:.2f}%"></i></span><b>{n:.2f}</b></td>'
                for n in scores[:2])
            native = (f'<span>{NATIVE[s["id"]]}</span><b>{scores[2]:.2f}</b>' if len(scores)==3 else '—')
            rows.append(f'<tr><th scope="row">{escape(s["name"])}</th>{common}<td>{native}</td></tr>')
        reading = loc if i else "Mean"
        panels.append(f'''<div id="tool-{key}" class="tool-view"{' hidden' if i else ''}>
          <table><caption class="sr">@@t:harnessCompare@@ · {text}</caption>
          <thead><tr><th scope="col">@@t:model@@</th><th scope="col">Codex</th>
          <th scope="col">Claude Code</th><th scope="col">@@t:harnessOther@@</th></tr></thead>
          <tbody>{''.join(rows)}</tbody></table>
          <p class="tool-takeaway">@@t:harnessRead{reading}@@</p></div>''')
    return f'''<figure class="tool-chart">
      <div class="tool-switch js-required" role="group" aria-label="@@t:harnessCompare@@">{''.join(options)}</div>
      <div aria-live="polite">{''.join(panels)}</div>
      <figcaption class="note">@@t:harnessNote@@</figcaption></figure>'''


def open_projects(projects):
    lines = []
    for p in projects:
        if not p.get("files"):
            continue
        link = escape(p["files"])
        lines.append(f'''<div><span>{p['id']}</span><strong>{escape(p["title"])}</strong>
          <a class="inline-link js-required" href="#cases?project={p['id']}&amp;agent=gpt">@@t:openTrace@@ @@i:arrow@@</a>
          <a class="inline-link" href="{link}" target="_blank" rel="noopener noreferrer">@@t:openFiles@@ @@i:out@@</a></div>''')
    return '<div class="open-projects">'+''.join(lines)+'</div>'



def stability(zh):
    """Aligned small multiples. No interpolation or connecting line to the separate final."""
    records = SCORES["P11"]
    rows = []
    for idx in (0, 1):
        label = escape(SYSTEMS[idx]['name'])
        values = records["checkpoints"][idx]
        bars = []
        for i, score in enumerate(values, 1):
            tooltip = f"T{i:02d} · {score:.2f}"
            detail = f'<b>{score:.2f}</b>' if i in (7,11) else ""
            bars.append(f'<i style="--points:{score:g}%" title="{tooltip}">{detail}</i>')
        desc = label + (" 逐次得分 " if zh else " checkpoint scores ") + ", ".join(
            f"T{i:02d} {v:.2f}" for i,v in enumerate(values,1))
        rows.append(f'''<div class="stability-row"><strong>{label}</strong>
            <div class="stability-bars" role="img" aria-label="{desc}">{''.join(bars)}</div>
            <span><small>@@t:stabilityFinal@@</small><b>{records["final"][idx]:.2f}</b></span></div>''')
    scale = ''.join(f'<span style="grid-column:{i}">T{i:02d}</span>' for i in [1,4,7,11,15])
    return f'''<figure class="stability-plot"><figcaption>@@t:stabilityChart@@</figcaption>
         {''.join(rows)}
         <div class="stability-row stability-scale" aria-hidden="true"><div>{scale}</div></div>
         <p class="note">@@t:stabilityCaption@@</p></figure>'''
