"""Render both locales from a single set of scores, IDs, times and URLs."""
import json
import re
import csv
from html import escape

from records import DATA, PROJECTS, RESULTS

COPY = json.loads((DATA / "copy.json").read_text(encoding="utf-8"))
ZH_CASES = json.loads((DATA / "projects.zh.json").read_text(encoding="utf-8"))
CASE_FIELDS = {"title", "short", "domain", "question", "brief", "change", "delivery"}
QUALITY = ["正确性", "完整性", "一致性", "专业性", "可用性"]
TARGETS = ["单份成果质量", "跨文件一致性", "整体验收"]
CHAPTERS = ["核心问题", "七个领域", "新增材料", "修订文件", "评测方法", "系统表现", "项目表现", "可用性", "片尾"]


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
    return {**RESULTS, "quality": QUALITY, "targets": TARGETS}, projects, {**film, "chapters": chapters}


def translate_csv(dest):
    """Keep numeric data and column order identical to the English downloads."""
    headers = {
        "leaderboard": ["模型", "执行框架", "最终交付得分", "过程得分", "通过项目数（≥75，共11个）",
                        "通过子任务数（≥90，共150个）", "单项目平均耗时（小时）", "单项目平均 Token 用量（百万）",
                        *[f"{x}（应用验收门槛前）" for x in QUALITY + TARGETS],
                        "项目通过率 ≥75 (%)", "子任务通过率 ≥90 (%)"],
        "projects": ["项目编号", "领域", "项目", "子任务数", "模型", "执行框架", "最终交付得分", "过程得分"],
        "checkpoints": ["项目编号", "领域", "项目", "模型", "执行框架", "子任务", "检查点得分"]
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
