import json
import re
import sys
from pathlib import Path

log = Path(sys.argv[1]).read_text()
log = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", log)
for line in log.splitlines():
    marker = "Error: answer: "
    if marker not in line:
        continue
    result = json.loads(line.split(marker, 1)[1])["operation"]
    details = result["result"]["details"]
    envelope = details["battleEnvelope"]
    frontier, checkpoint = envelope["frontier"], envelope["checkpoint"]
    assert result["name"] == "fill_battle_hole"
    assert details["code"] == "BATTLE_TRANSACTION_DEFECT"
    assert details["issue"] == {"tag": "foreignTransaction"}
    assert checkpoint["currentActorId"] == "fighter"
    assert frontier["replaySubject"]["command"] == "castTriggeredReactionSpell"
    assert [hole["label"] for hole in frontier["holes"]] == ["Spell damage (2d10-fire)"]
    creatures = {creature["combatantId"]: creature for creature in checkpoint["combatants"]}
    fighter = creatures["fighter"]
    wizard = creatures["wizard"]
    assert fighter["hp"] == fighter["maxHp"] - 7
    assert fighter["movement"]["speedFeet"] == 20
    assert wizard["hp"] == wizard["maxHp"]
    assert creatures["druid"]["concentrating"]
    print("The final Rebuke dice were refused and the table retained the same damage question.")
    break
else:
    raise SystemExit("No terminating public tool error found.")
