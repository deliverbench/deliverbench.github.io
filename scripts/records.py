"""Validated, display-only data shared by the static page, charts and downloads."""
from pathlib import Path
import csv
import json
import re
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RESULTS = json.loads((DATA / "results.json").read_text(encoding="utf-8"))
ADDITIONAL = json.loads((DATA / "additional.json").read_text(encoding="utf-8"))
PROJECTS = json.loads((DATA / "projects.json").read_text(encoding="utf-8"))
SYSTEMS = RESULTS["systems"]
SCORES = RESULTS["scores"]
URL = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))["url"]
BIB = (DATA / "deliverbench.bib").read_text(encoding="utf-8")


def validate():
    """Tolerances account for rounding of the reported tables in the paper."""
    assert len(PROJECTS) == RESULTS["projects"] == 11
    assert len({p["domain"] for p in PROJECTS}) == RESULTS["domains"] == 7
    assert sum(p["inputs"] for p in PROJECTS) == RESULTS["inputs"] == 669
    assert sum(p["subtasks"] for p in PROJECTS) == RESULTS["subtasks"] == 150
    assert len(SYSTEMS) == len({s["id"] for s in SYSTEMS}) == 7
    assert list(SCORES) == [p["id"] for p in PROJECTS]
    assert [p["id"] for p in PROJECTS if p.get("files")] == ["P02", "P08", "P10"]
    assert all(s["final"] >= t["final"] for s, t in zip(SYSTEMS, SYSTEMS[1:]))
    below = 0
    for i, system in enumerate(SYSTEMS):
        points, processes, finals = [], [], []
        for p in PROJECTS:
            r = SCORES[p["id"]]
            assert len(SYSTEMS) == len(r["checkpoints"]) == len(r["final"]) == len(r["process"])
            seq = r["checkpoints"][i]
            assert len(seq) == p["subtasks"]
            points.extend(seq)
            assert abs(mean(seq) - r["process"][i]) <= .005001
            processes.append(mean(seq))
            finals.append(r["final"][i])
            below += r["final"][i] < r["process"][i]
        assert all(0 <= n <= 100 for n in points + finals + processes + system["dimensions"] + system["targets"])
        assert len(system["dimensions"]) == len(RESULTS["quality"]) == 5
        assert len(system["targets"]) == len(RESULTS["targets"]) == 3
        assert len(points) == 150
        assert system["tasksPassed"] == sum(n >= 90 for n in points)
        assert system["projectsPassed"] == sum(n >= 75 for n in finals)
        assert abs(mean(processes) - system["process"]) <= .005001
        assert abs(mean(finals) - system["final"]) < .010001
        assert system["final"] < system["process"]
        assert (ROOT / "assets/models" / system["logo"]).is_file()
    assert below == 59
    assert abs(mean(s["process"] - s["final"] for s in SYSTEMS) - 11.86) < .01
    assert BIB.count(" and\n") == 23
    # These are aggregate results from a separate evaluation. Completion
    # counts carry no information about the number of passing projects.
    rows = ADDITIONAL["systems"]
    assert ADDITIONAL["projects"] == 10
    assert len(rows) == len({s["name"] for s in rows}) == 8
    assert sum(s["completed"] for s in rows) == 77
    assert all(float(a["meanPercent"]) >= float(b["meanPercent"]) for a,b in zip(rows,rows[1:]))
    for row in rows:
        assert set(row) <= {"name", "nameZh", "harness", "meanPercent", "completed"}
        assert row["name"] and row["harness"]
        assert re.fullmatch(r"\d+\.\d{2}", row["meanPercent"]) and 0 <= float(row["meanPercent"]) <= 100
        assert isinstance(row["completed"], int) and 0 < row["completed"] <= ADDITIONAL["projects"]


def additional_name(row, zh):
    return row.get("nameZh", row["name"]) if zh else row["name"]


def export_additional(dest):
    for zh in (False, True):
        name = "additional.zh.csv" if zh else "additional.csv"
        header = (["模型", "执行框架", "平均得分 (%)", "完赛项目数（共 10 个）"] if zh else
                  ["Model", "Harness", "Mean score (%)", "Projects completed (out of 10)"])
        with (dest/name).open("w", newline="", encoding="utf-8-sig" if zh else "utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(header)
            for s in ADDITIONAL["systems"]:
                writer.writerow([additional_name(s, zh), s["harness"], s["meanPercent"], s["completed"]])


def export_csv(dest):
    dest.mkdir(exist_ok=True)
    for name, header, rows in [
        ("leaderboard",
         ["Model", "Harness", "Final score", "Process score", "Projects >=75 out of 11",
          "Subtasks >=90 out of 150", "Mean hours per project", "Mean tokens per project (M)",
          *[f"{x} (before gates)" for x in RESULTS["quality"] + RESULTS["targets"]],
          "Project pass rate >=75 (%)", "Subtask pass rate >=90 (%)"],
         [[s["name"], s["harness"], f'{s["final"]:.2f}', f'{s["process"]:.2f}',
           s["projectsPassed"], s["tasksPassed"], s["hours"], s["tokens"],
           *s["dimensions"], *s["targets"],
           f'{100*s["projectsPassed"]/RESULTS["projects"]:.1f}',
           f'{100*s["tasksPassed"]/RESULTS["subtasks"]:.1f}'] for s in SYSTEMS]),
        ("projects", ["ID", "Domain", "Project", "Subtasks", "Model", "Harness", "Final score", "Process score"],
         [[p["id"], p["domain"], p["title"], p["subtasks"], s["name"], s["harness"],
           f'{SCORES[p["id"]]["final"][i]:.2f}', f'{SCORES[p["id"]]["process"][i]:.2f}']
          for p in PROJECTS for i, s in enumerate(SYSTEMS)]),
        ("checkpoints", ["ID", "Domain", "Project", "Model", "Harness", "Subtask", "Checkpoint score"],
         [[p["id"], p["domain"], p["title"], s["name"], s["harness"], f"T{j:02d}", v]
          for p in PROJECTS for i, s in enumerate(SYSTEMS)
          for j, v in enumerate(SCORES[p["id"]]["checkpoints"][i], 1)])
    ]:
        with (dest / f"{name}.csv").open("w", newline="", encoding="utf-8") as file:
            out = csv.writer(file)
            out.writerow(header)
            out.writerows(rows)
    (dest / "deliverbench.bib").write_text(BIB, encoding="utf-8")
    export_additional(dest)


if __name__ == "__main__":
    validate()
    print("Verified 7 systems, 77 project outcomes, 1,050 checkpoint scores.")
