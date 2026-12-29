import json
from pathlib import Path

evidence = Path(__file__).resolve().parent
base = json.loads((evidence / "base-0.itf.json").read_text())
repaired = json.loads((evidence / "repaired-0.itf.json").read_text())
assert base["vars"] == repaired["vars"]
assert base["states"] == repaired["states"]
assert len(repaired["states"]) == 24
print("Equivalent model states: 24 (initialization and 23 transitions)")
for state in repaired["states"]:
    print(state["#meta"]["index"], state["mbt::actionTaken"])
print("Final view:", json.dumps(repaired["states"][-1]["scene"]["view"], sort_keys=True))
