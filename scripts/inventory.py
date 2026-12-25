"""Aggregate public counts only. A checkpoint file can be a revision of an earlier one."""
from collections import Counter
from html import escape
import json
from statistics import median
from records import DATA, PROJECTS, RESULTS

FILES = json.loads((DATA / "materials.json").read_text(encoding="utf-8"))
CATEGORIES = {
    "Documents": ("docx", "pdf", "pptx", "doc"),
    "Tables": ("xlsx", "csv", "xls"),
    "Records": ("jsonl", "json"),
    "Text": ("md", "eml", "txt", "html"),
    "Code": ("sh", "py", "toml", "yaml"),
    "Visuals": ("jpg", "jpeg", "png", "dwg"),
    "Other": ("extensionless", "zip"),
}


def totals(field):
    return sum((Counter(p[field]) for p in FILES.values()), Counter())


def validate():
    assert list(FILES) == [p["id"] for p in PROJECTS]
    for p in PROJECTS:
        row = FILES[p["id"]]
        assert sum(row["inputs"].values()) == p["inputs"]
        assert all(type(x) is int and x > 0 for field in ("inputs","checkpoints") for x in row[field].values())
        assert type(row["folders"]) is int and row["folders"] >= 0
    inputs, stages = totals("inputs"), totals("checkpoints")
    names = [name for group in CATEGORIES.values() for name in group]
    assert len(names) == len(set(names)) and set(names) == set(inputs)
    assert set(stages) <= set(inputs)
    assert sum(inputs.values()) == RESULTS["inputs"] == 6627
    assert len(set(inputs)-{"extensionless"}) == 22 and inputs["extensionless"] == 176
    assert median(p["inputs"] for p in PROJECTS) == 58
    assert sum(stages.values()) == 400 and sum(x["folders"] for x in FILES.values()) == 24
    assert stages["xlsx"] == 158 and stages["csv"] == 42 and stages["docx"] == 104
    assert sum(stages[n] for n in CATEGORIES["Tables"]) * 2 == sum(stages.values())
    # Check the individual counts used in the article, captions and project examples.
    examples = {
        "P01": {"jpg": 39, "xlsx": 5},
        "P02": {"xlsx": 17, "pdf": 11},
        "P03": {"xlsx": 52},
        "P04": {"dwg": 2},
        "P05": {"xlsx": 16},
        "P06": {"csv": 16},
        "P08": {"pdf": 13},
        "P10": {"docx": 19},
        "P11": {"jsonl": 1017, "eml": 30},
    }
    for pid, expected in examples.items():
        assert expected.items() <= FILES[pid]["inputs"].items()
    assert sum(FILES["P11"]["inputs"].values()) == 6100
    assert FILES["P05"]["folders"] == 1
    assert FILES["P06"]["checkpoints"]["py"] == 7 and FILES["P06"]["checkpoints"]["csv"] == 31
    assert FILES["P09"]["checkpoints"]["docx"] == 54
    assert sum(FILES["P04"]["inputs"][k] for k in ("jpg","jpeg","png")) == 48
    assert sum(FILES["P07"]["checkpoints"].values()) == 29
    assert next(p["subtasks"] for p in PROJECTS if p["id"] == "P07") == 21


def figure(projects):
    # Native disclosures expose all extension counts without running JavaScript.
    inputs, stages = totals("inputs"), totals("checkpoints")

    def cell(value, field, total=None):
        bar = f'<i aria-hidden="true" style="--share:{100*value/total:.4f}%"></i>' if total else ""
        return (f'<span class="file-count {field}"><span class="sr">@@t:{field}@@ </span>'
                f'{bar}<b>{value:,}</b></span>')

    rows = []
    for group, names in CATEGORIES.items():
        parts = []
        for name in names:
            label = name.upper() if name != "extensionless" else "@@t:fileUnnamed@@"
            parts.append(f'''<div data-extension="{name}" class="file-row file-format">
                <span>{label}</span>{cell(inputs[name],"fileInputs")}{cell(stages[name],"fileOutputs")}</div>''')
        rows.append(f'''<details class="file-family">
              <summary class="file-row">
                <span class="family-label">@@i:chev-right@@ @@t:family{group}@@</span>
                {cell(sum(inputs[n] for n in names),"fileInputs",sum(inputs.values()))}
                {cell(sum(stages[n] for n in names),"fileOutputs",sum(stages.values()))}
              </summary>
              <div>{"".join(parts)}</div>
            </details>''')

    options = ''.join(f'<option value="{p["id"]}">{p["id"]} · {escape(p["title"])}</option>' for p in projects)
    return f'''<figure class="inventory" aria-labelledby="file-title">
          <figcaption>
            <b id="file-title">@@t:fileCaption@@</b>
            <label class="js-required"><span class="sr">@@t:fileChoose@@</span>
              <select id="file-scope" aria-controls="file-list file-description">
                <option value="all">@@t:fileAll@@</option>{options}
              </select>
            </label>
          </figcaption>
          <div id="file-list">
            <div class="file-row file-head">
              <span>@@t:fileFamily@@</span>
              <div>@@t:fileInputs@@ <strong id="file-total-in">{sum(inputs.values()):,}</strong></div>
              <div>@@t:fileOutputs@@ <strong id="file-total-out">{sum(stages.values()):,}</strong></div>
            </div>
            {"".join(rows)}
          </div>
          <div id="file-description">
            <div role="status" aria-atomic="true">
              <p id="file-count-note">@@t:fileCounts@@</p>
              <p id="file-example">@@t:fileExample@@</p>
            </div>
            <a class="inline-link" id="file-timeline" href="#input-batches" hidden>@@t:fileToBatches@@ @@i:arrow@@</a>
          </div>
        </figure>'''
