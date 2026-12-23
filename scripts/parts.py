"""Accessible static fragments. JavaScript enhances the default reading experience."""
from html import escape
from records import SYSTEMS, RESULTS, ADDITIONAL, additional_name

NAV = {
    "leaderboard": "@@t:leaderboard@@",
    "motivation": "@@t:workflow@@",
    "benchmark": "@@t:benchmarkLink@@",
    "findings": "@@t:findings@@",
    "cases": "@@t:cases@@",
    "resources": "@@t:resources@@",
}
ICONS = {
    "out": "M5 19 19 5M6 5h13v13",
    "arrow": "M4 12h16m-6-6 6 6-6 6",
    "back": "M20 12H4m6-6-6 6 6 6",
    "down": "M12 4v16m-6-6 6 6 6-6",
    "up": "M12 20V4m-6 6 6-6 6 6",
    "download": "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
    "paper": "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4",
    "close": "M6 6l12 12M6 18 18 6",
    "pause": "M9 5v14m6-14v14",
    "play": "M7 5v14l11-7Z",
    "chev": "M6 9l6 6 6-6",
    "chev-right": "M9 6l6 6-6 6",
    "menu": "M3 6h18M3 12h18M3 18h18",
    "compare": "M3 7h16l-4-4M21 17H5l4 4",
    "table": "M3 4h18v16H3zM3 10h18M3 15h18M10 4v16",
    "chart": "M3 20V4m0 16h18M8 16v-5M13 16V4M18 16V8",
    "copy": "M8 8h12v13H8zM4 16V3h12",
    "check": "M4 13l5 5L20 6",
    "expand": "M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6",
    "layers": "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
    "clock": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
    "share": "M9 15l6-6M7 9l-2 2a5 5 0 0 0 7 7l2-2M10 8l2-2a5 5 0 0 1 7 7l-2 2",
    "sort": "M8 9l4-4 4 4M8 15l4 4 4-4",
    "zoom": "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6",
    "workflow": "M3 3h6v6H3zM15 15h6v6h-6zM6 9v6a3 3 0 0 0 3 3h6M14 6h4v4",
    "package": "M12 22 3 17V7l9-5 9 5v10zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
    "code": "M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18",
    "repeat": "M3 11a9 9 0 1 1 2 7M3 4v7h7",
    "files": "M3 6h7l2 2h9v12H3zM5 3h6l2 2h6",
    "message": "M4 4h16v12H9l-5 4zM8 9h8M8 12h5",
    "review": "M4 3h15v6M4 3v18h7M8 8h6M8 12h3M13 18l7-7 2 2-7 7-3 1z",
    "sheet": "M5 3h14v18H5zM5 8h14M5 12h14M5 16h14M11 8v13",
    "slides": "M3 5h18v12H3zM12 17v4M7 13l4-4 4 3 3-3",
}


def svg_sprite():
    return '<svg style="display:none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' + "".join(
        f'<symbol id="ico-{key}" viewBox="0 0 24 24"><path d="{path}"/></symbol>' for key, path in ICONS.items()
    ) + '</svg>'


def icon(key):
    assert key in ICONS, key
    return f'<svg class="i i-{key}" aria-hidden="true" focusable="false"><use href="#ico-{key}"/></svg>'


SUBNAV = {
    "motivation": [("delegation", "Delegation"), ("revision", "Revision")],
    "benchmark": [("construction", "Build"), ("input-batches", "Inputs"),
                  ("feedback", "Feedback"), ("scoring", "Score")],
    "findings": [("gap", "Gap"), ("project-results", "Map"), ("quality-cost", "Uses"),
                 ("harness", "Tools"), ("reliability", "Validity")],
    "cases": [("trajectories", "Trace"), ("audit-evidence", "Auditing"),
              ("recovery", "Repair"), ("stability", "Stability")],
}


def nav(rail=False):
    entries = []
    for i, (key, label) in enumerate(NAV.items(), 1):
        number = f"<span>{i:02d}</span>" if rail else ""
        entries.append(f'<a href="#{key}" data-link="{key}">{number}{label}</a>')
        if rail and key in SUBNAV:
            targets = "".join(
                f'<a data-topic="{anchor}" href="#{anchor}">@@t:rail{name}@@</a>'
                for anchor, name in SUBNAV[key])
            entries.append(f'<div class="topics" data-section="{key}">{targets}</div>')
    return "\n".join(entries)


def system_name(s):
    return (f'<div class="system"><img src="assets/models/{s["logo"]}" alt="" width="29" height="29">'
            f'<div>{escape(s["name"])}<small>{escape(s["harness"])}</small></div></div>')


def rate_cell(count, total):
    return (f'<td><span class="rate">{100*count/total:.1f}%</span>'
            f'<small class="count">{count}/{total}</small></td>')


def rows():
    result = []
    for i, s in enumerate(SYSTEMS, 1):
        result.append(f"""<tr><td class="rank">{i:02d}</td><th scope="row">{system_name(s)}</th>
        {rate_cell(s['projectsPassed'], RESULTS['projects'])}<td class="ordered">{s['final']:.2f}</td>
        {rate_cell(s['tasksPassed'], RESULTS['subtasks'])}<td>{s['process']:.2f}</td></tr>""")
    return "\n".join(result)


def additional_rows(zh):
    rows = []
    for s in ADDITIONAL["systems"]:
        name = escape(additional_name(s, zh))
        harness = escape(s["harness"])
        score, count = s["meanPercent"], s["completed"]
        rows.append(f"""<tr data-mean="{score}" data-completed="{count}">
              <th scope="row"><b>{name}</b><small>{harness}</small></th>
              <td>{harness}</td>
              <td><div class="mean-cell"><b>{score}%</b><span aria-hidden="true"><i style="width:{score}%"></i></span></div></td>
              <td>{count}<span> / {ADDITIONAL["projects"]}</span></td>
            </tr>""")
    return "\n".join(rows)


def hero():
    # Coordinates match the studio model's native artboard. The scene itself remains still.
    return f"""<figure class="stage" aria-label="@@t:stageLabelFull@@">
      <div class="model-art">
        <img class="diorama" src="assets/workspace.webp" fetchpriority="high" width="1402" height="1122"
             alt="@@t:stageImage@@">
        <svg class="overlay" viewBox="0 0 1402 1122" aria-hidden="true">
          <defs><filter id="shine" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="7"/></filter></defs>
          <path id="route" d="M843 838 L870 826 L941 756 Q957 747 926 739 L757 678 Q729 667 746 649 L774 620 Q794 601 737 583 L669 568 L605 600 L528 627 L272 703 L528 627 L613 601 L729 565 Q746 562 746 545 L746 460 Q746 444 761 440 L804 426 L693 388 Q673 380 688 368 L732 342"/>
          <g id="path-live"></g>
          <g id="beacon"><circle r="25" fill="#ff9705" opacity=".87" filter="url(#shine)"/><circle r="13" fill="#fa8113" stroke="white" stroke-width="5"/></g>
        </svg>
        <div class="stages" aria-hidden="true">
          <div class="tag tag-0">{icon("paper")}@@t:stageBrief@@</div>
          <div class="tag tag-1">{icon("sheet")}@@t:stageInput@@</div>
          <div class="tag tag-2">{icon("workflow")}@@t:stageRevise@@</div>
          <div class="tag tag-3">{icon("package")}@@t:stageFinish@@</div>
        </div>
      </div>
      <figcaption class="filmstrip js-required">
        <button class="icon-btn small motion-button" aria-label="@@t:pauseStage@@">{icon("pause")}</button>
        <div class="chapters" role="group" aria-label="@@t:stageChoice@@">
        {''.join(f'<button data-step="{i}"><i></i>{t}</button>' for i,t in enumerate(['@@t:phaseBrief@@','@@t:phaseInputs@@','@@t:phaseRevise@@','@@t:phaseDelivery@@']))}
        </div>
      </figcaption>
    </figure>"""


def workbench():
    return f"""<div class="workbench" data-phase="0">
      <div class="workhead">
        <div class="minor">{icon('workflow')}@@t:example@@</div>
        <div class="controls js-required">
          <button class="icon-btn bench-play" aria-label="@@t:workPlay@@">{icon('play')}</button>
          <button class="icon-btn bench-back" aria-label="@@t:workPrev@@">{icon('back')}</button>
          <button class="icon-btn bench-next" aria-label="@@t:workNext@@">{icon('arrow')}</button>
        </div>
      </div>
      <div class="work-message">
        <div class="client"><span id="who">@@t:clientBrief@@</span><b id="says">@@t:briefQuote@@</b></div>
        <p id="comment">@@t:briefNote@@</p>
      </div>
      <div class="artifacts" role="group" aria-label="@@t:exampleFiles@@">
        <div class="file workbook" data-artifact="0">
          <div class="toolbar"><i>{icon("sheet")}</i>@@t:schedule@@ <span class="doc-state">@@t:draft@@</span></div>
          <div class="grid-sheet">
            <span></span><span>A</span><span>B</span>
            <span>1</span><b>@@t:plan@@</b><b>@@t:quantity@@</b>
            <span>2</span><span>@@t:sites@@</span><strong data-number="sites">3</strong>
            <span>3</span><span>@@t:perSite@@</span><span>2</span>
            <span>4</span><span>@@t:totalDays@@</span><strong data-number="days">6</strong>
          </div>
        </div>
        <div class="file slides" data-artifact="2">
          <div class="toolbar"><i>{icon("slides")}</i>@@t:slides@@ <span class="doc-state">@@t:draft@@</span></div>
          <div class="slide-body">
            <small>@@t:review@@</small><h4>@@t:timeline@@</h4>
            <div class="ticks">{''.join(f'<i>{n}</i>' for n in range(1,9))}</div>
            <div class="timeline">{''.join(f'<span></span>' for _ in range(4))}</div>
            <div class="sum"><strong data-number="sites">3</strong>@@t:siteUnit@@<i></i> <strong data-number="days">6</strong>@@t:daysUnit@@</div>
          </div>
        </div>
        <div class="file memo" data-artifact="1">
          <div class="toolbar"><i>{icon("paper")}</i>@@t:memo@@ <span class="doc-state">@@t:draft@@</span></div>
          <div class="memo-body">
            <small>@@t:reviewMemo@@</small><h4>@@t:scopeOfWork@@</h4>
            <p>@@t:memoBody@@</p>
          </div>
        </div>
      </div>
      <div class="steps js-required" role="group" aria-label="@@t:stageSwitch@@">
        {''.join(f'<button data-work="{i}" aria-pressed="{str(i==0).lower()}"><span>0{i+1}</span>{s}</button>' for i,s in enumerate(['@@t:firstDraft@@','@@t:newScope@@','@@t:partial@@','@@t:handoff@@']))}
      </div>
    </div>"""


def project_options(projects):
    return ''.join(f'<option value="{p["id"]}">{p["id"]} · {escape(p["title"])}</option>' for p in projects)


def system_options():
    return ''.join(f'<option value="{i}">{escape(s["name"])} · {escape(s["harness"])}</option>' for i,s in enumerate(SYSTEMS))


def fallback_cases(projects):
    return ''.join(f'<details><summary>{p["id"]} · {escape(p["title"])}</summary>'
                   f'<p>{escape(p["brief"])} {escape(p["change"])} {escape(p["delivery"])}</p></details>'
                   for p in projects)


def chapters(film):
    return ''.join(f'<button data-seek="{t}"><span>{t//60}:{t%60:02d}</span>{title}</button>' for t,title in film["chapters"])


def captions(film, idx):
    def stamp(seconds):
        val = round(seconds * 1000)
        return f"00:{val//60000:02d}:{val//1000%60:02d}.{val%1000:03d}"
    return "WEBVTT\n\n" + "\n\n".join(
        f"{stamp(item[0])} --> {stamp(item[1])}\n{item[idx]}" for item in film["captions"]
    ) + "\n"
