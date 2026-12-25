"""Print public extension counts from the project definitions. No source paths are exported."""
from collections import Counter
import json
from pathlib import Path
import sys


def counts(folder):
    manifest = json.loads((folder / "materials.json").read_bytes())["files"]
    stages = json.loads((folder / "spec.json").read_bytes())["stages"]
    inputs, outputs = Counter(), Counter()
    for record in manifest.values():
        path = folder / record["path"]
        suffix = Path(record["destination"]).suffix.lower()
        assert path.is_file() and path.suffix.lower() == suffix
        inputs[suffix.lstrip(".") or "extensionless"] += 1
    assert len({r["path"] for r in manifest.values()}) == len(manifest)
    assert len({r["destination"] for r in manifest.values()}) == len(manifest)

    folders = 0
    for stage in stages:
        sid = stage["id"]
        instructions = (folder / "steps" / sid / "instruction.md").read_text(encoding="utf-8")
        targets = stage["outputs"].values()
        assert len(set(targets)) == len(targets)
        for target in targets:
            assert f"/checkpoints/{sid}/" in target
            path = Path(target)
            if path.suffix:
                outputs[path.suffix[1:].lower()] += 1
            else:
                # Only the 24 explicitly specified directories count as folders.
                assert path.name + "/" in instructions
                folders += 1
    return dict(inputs=dict(sorted(inputs.items())), checkpoints=dict(sorted(outputs.items())), folders=folders)


if __name__ == "__main__":
    root = Path(sys.argv[1])
    stats = {f"P{i:02d}": counts(root / f"P{i:02d}") for i in range(1, 12)}
    print(json.dumps(stats, indent=2))
