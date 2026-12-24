"""Published measurements. Compute every displayed result from the same release."""
import csv
import json
from math import isclose, isfinite
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RESULTS = json.loads((DATA / "results.json").read_text(encoding="utf-8"))
PROJECTS = json.loads((DATA / "projects.json").read_text(encoding="utf-8"))
SYSTEMS = RESULTS["systems"]
SCORES = RESULTS["scores"]
URL = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))["url"]
BIB = (DATA / "deliverbench.bib").read_text(encoding="utf-8")
PASS_PROJECT, PASS_STAGE = 75, 90


def validate():
    assert len(PROJECTS) == RESULTS["projects"] == 11
    assert len({p["domain"] for p in PROJECTS}) == RESULTS["domains"] == 7
    assert sum(p["inputs"] for p in PROJECTS) == RESULTS["inputs"] == 6627
    assert sum(p["inputs"] - p["initialInputs"] for p in PROJECTS) == RESULTS["laterInputs"] == 740
    assert sum(p["subtasks"] for p in PROJECTS) == RESULTS["subtasks"] == 156
    assert [p["subtasks"] for p in PROJECTS] == [18,13,16,10,15,10,21,12,18,8,15]
    assert sum(p["criteria"] for p in PROJECTS) == RESULTS["criteria"]
    assert sum(p["finalCriteria"] for p in PROJECTS) == RESULTS["finalCriteria"]
    assert sum(p["onRequest"] for p in PROJECTS) == 87
    assert sum(p["feedback"] for p in PROJECTS) == 47
    assert sum(p["feedback"] > 0 for p in PROJECTS) == 8
    assert RESULTS["criteria"] == 8066 and RESULTS["finalCriteria"] == 1806
    assert len(SYSTEMS) == len({s["id"] for s in SYSTEMS}) == 9
    assert list(SCORES) == [p["id"] for p in PROJECTS]
    assert [p["id"] for p in PROJECTS if p.get("files")] == ["P02", "P08", "P10"]
    assert all(s["final"] >= t["final"] for s,t in zip(SYSTEMS, SYSTEMS[1:]))
    assert [s["harness"] for s in SYSTEMS] == ["Codex"] + ["Claude Code"] * 8
    below = 0
    for i, system in enumerate(SYSTEMS):
        stages = []
        for p in PROJECTS:
            r = SCORES[p["id"]]
            assert set(r) == {"checkpoints", "final", "process", "hours", "tokens"}
            assert all(len(a) == len(SYSTEMS) for a in r.values())
            seq = r["checkpoints"][i]
            assert len(seq) == p["subtasks"]
            stages.extend(seq)
            assert all(isfinite(n) and 0 <= n <= 100 for n in [*seq,r["process"][i],r["final"][i]])
            assert all(isfinite(r[k][i]) and r[k][i] > 0 for k in ("hours","tokens"))
            below += r["final"][i] < r["process"][i]
        # Accepted process scores pool the stage credits and possible weights.
        # Averaging the displayed checkpoint percentages would change the metric.
        for field in ("process","final","hours","tokens"):
            assert isclose(system[field], mean(r[field][i] for r in SCORES.values()), abs_tol=2e-9)
        assert len(stages) == 156
        assert system["tasksPassed"] == sum(n >= PASS_STAGE for n in stages)
        assert system["projectsPassed"] == sum(r["final"][i] >= PASS_PROJECT for r in SCORES.values())
        assert isclose(system["process"]-system["final"], system["gap"], abs_tol=2e-9)
        assert system["gap"] > 0
        assert (ROOT / "assets/models" / system["logo"]).is_file()
    assert round(SCORES['P09']['final'][7], 2) == 78.86 and SCORES['P09']['checkpoints'][7][16] == 0
    assert below == 64
    assert sum(s["projectsPassed"] for s in SYSTEMS) == 10
    assert sum(s["tasksPassed"] for s in SYSTEMS) == 98
    assert round(mean(s["gap"] for s in SYSTEMS),2) == 4.79
    assert BIB.count(" and\n") == 23


def ranked_systems():
    """Sort the summary only. Project and checkpoint arrays use their original indices."""
    return sorted(SYSTEMS, key=lambda s: (-s["projectsPassed"], -s["final"]))


def export_csv(dest):
    """Write one canonical CSV for each level. language.py supplies the Chinese labels."""
    dest.mkdir(exist_ok=True)
    project_rows, checkpoints = [], []
    for p in PROJECTS:
        r = SCORES[p['id']]
        for i, s in enumerate(SYSTEMS):
            head = [p["id"],p["domain"],p["title"]]
            identity = [s["name"], s["harness"]]
            n = sum(v >= PASS_STAGE for v in r["checkpoints"][i])
            project_rows.append([*head, p["subtasks"], *identity,
                f'{r["final"][i]:.2f}',f'{r["process"][i]:.2f}', int(r["final"][i] >= PASS_PROJECT), n,
                f'{100*n/p["subtasks"]:.1f}',f'{r["hours"][i]:.2f}',f'{r["tokens"][i]:.1f}'])
            for j, value in enumerate(r["checkpoints"][i],1):
                checkpoints.append([*head, *identity, f"T{j:02d}", f"{value:.2f}"])
    summary = [[s["name"], s["harness"],
                f'{100*s["projectsPassed"]/RESULTS["projects"]:.1f}', s["projectsPassed"], f'{s["final"]:.2f}',
                f'{100*s["tasksPassed"]/RESULTS["subtasks"]:.1f}', s["tasksPassed"], f'{s["process"]:.2f}',
                f'{s["hours"]:.2f}', f'{s["tokens"]:.1f}'] for s in ranked_systems()]
    for name, header, rows in [
        ("leaderboard", ["Model", "Harness", "Project pass rate >=75 (%)", "Projects passed out of 11", "Final score",
            "Stage pass rate >=90 (%)", "Stages passed out of 156", "Process score",
            "Mean agent time per project (h)", "Mean agent tokens per project incl. cache (M)"], summary),
        ("projects", ["ID","Domain","Project","Stages","Model","Harness","Final score","Process score",
            "Final score >=75 (1=yes)","Stages >=90","Stage pass rate >=90 (%)",
            "Agent time (h)","Agent tokens incl. cache (M)"], project_rows),
        ("checkpoints", ["ID","Domain","Project","Model","Harness","Stage","Checkpoint score"], checkpoints),
    ]:
        with (dest / f"{name}.csv").open("w", newline="", encoding="utf-8") as file:
            writer = csv.writer(file)
            writer.writerow(header)
            writer.writerows(rows)
    (dest / "deliverbench.bib").write_text(BIB, encoding="utf-8")


if __name__ == "__main__":
    validate()
    print("Verified 9 systems, 99 project outcomes, 1,404 checkpoint scores.")
