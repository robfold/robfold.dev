"""Regenerate the browser data from a local checkout of github.com/robfold/ste-ko at v0.6.0."""
import json
import runpy
import sys
from pathlib import Path

src = Path(sys.argv[1]).resolve()
version = (src / "VERSION").read_text().strip()
if version != "0.6.0":
    raise SystemExit("Expected STE-KO v0.6.0")
lint = runpy.run_path(str(src / "scripts/lint.py"))
rules = {name: lint[name].pattern for name in ("DOUBLE_PASSIVE", "TILDE_RANGE", "ELLIPSIS_END", "ECHO_OPEN")}
rules["limits"] = lint["SURFACES"]
rules["dictionary"] = [(p.pattern, a, b) for p, a, b in lint["load_dictionary"]()]
out = Path(__file__).resolve().parents[1] / "static/ste-ko-check/rules.js"
notice = (src / "LICENSE").read_text()
out.write_text("/* STE-KO v0.6.0 · generated with scripts/ste-ko-data.py\n" + notice +
               "*/\nconst STE = " + json.dumps(rules, ensure_ascii=False, indent=2) + ";\n")
