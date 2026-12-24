"""Render both locales from a single set of scores, IDs, times and URLs."""
import json
import re
import csv
from html import escape

from records import DATA, PROJECTS, RESULTS

COPY = json.loads((DATA / "copy.json").read_text(encoding="utf-8"))
ZH_CASES = json.loads((DATA / "projects.zh.json").read_text(encoding="utf-8"))
CASE_FIELDS = {"title", "short", "domain", "question", "brief", "change", "delivery"}
CHAPTERS = ["核心问题", "七个领域", "新增材料", "修订文件", "评测方法", "系统表现", "项目表现", "项目通过率", "片尾"]


def localize(html, zh):
    # Only reviewed in-repo copy can contain markup. Do not translate research JSON.
    return re.sub(r"@@t:([A-Za-z]+)@@", lambda m: COPY[m[1]][int(zh)], html)


def switch(zh):
    labels = [("en", "EN", "EN · English", "index.html"), ("zh-CN", "中文", "简体中文", "zh.html")]
    items = []
    for i, (lang, label, name, file) in enumerate(labels):
        attrs = f'lang="{lang}" aria-label="{escape(name)}"'
        if i == int(zh):
            items.append(f'<span lang="{lang}" aria-current="page">{label}</span>')
        else:
            items.append(f'<a {attrs} rel="alternate" hreflang="{lang}" href="{file}">{label}</a>')
    return "".join(items)


def content(film, zh):
    if not zh:
        return RESULTS, PROJECTS, film
    assert set(ZH_CASES) == {p["id"] for p in PROJECTS}
    assert all(set(case) == CASE_FIELDS and all(case.values()) for case in ZH_CASES.values())
    projects = [{**p, **ZH_CASES[p["id"]]} for p in PROJECTS]
    assert len({p["domain"] for p in projects}) == RESULTS["domains"]
    assert len(CHAPTERS) == len(film["chapters"])
    chapters = [[start, title] for (start, _), title in zip(film["chapters"], CHAPTERS)]
    return RESULTS, projects, {**film, "chapters": chapters}


def translate_csv(dest):
    """Keep numeric data and column order identical to the English downloads."""
    headers = {
        "leaderboard": ["模型", "执行框架", "项目通过率 ≥75 (%)", "通过项目数（共11个）", "最终交付得分",
                        "阶段通过率 ≥90 (%)", "通过阶段数（共156个）", "过程得分",
                        "单项目平均作答用时（小时）", "单项目平均作答 Token（百万，含缓存）"],
        "projects": ["项目编号", "领域", "项目", "阶段数", "模型", "执行框架", "最终交付得分", "过程得分",
                     "项目通过 ≥75（1为通过）", "通过阶段数 ≥90", "阶段通过率 ≥90 (%)",
                     "作答用时（小时）", "作答 Token（百万，含缓存）"],
        "checkpoints": ["项目编号", "领域", "项目", "模型", "执行框架", "阶段", "检查点得分"],
    }
    for stem, titles in headers.items():
        with (dest / f"{stem}.csv").open(encoding="utf-8", newline="") as source, \
             (dest / f"{stem}.zh.csv").open("w", encoding="utf-8-sig", newline="") as target:
            reader = csv.reader(source)
            writer = csv.writer(target)
            assert len(next(reader)) == len(titles)
            writer.writerow(titles)
            for row in reader:
                if stem != "leaderboard":
                    case = ZH_CASES[row[0]]
                    row[1:3] = [case["domain"], case["title"]]
                writer.writerow(row)
