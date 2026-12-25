"""Sheets of characters for the oracle: one caster of each class, level 17, who has prepared every spell of
the class list that has a translation."""

SLOTS = [4, 3, 3, 3, 2, 1, 1, 1, 1]
HALF = [4, 3, 3, 3, 1]
LEVEL = 17


def casters(recs, usable):
    out = {}
    for rid, r in sorted(recs.items()):
        if r["kind"] != "class" or "spellcasting" not in r:
            continue
        name, casting = r["className"], r["spellcasting"]
        access = casting["preparedAccess"]
        leveled = access["spellIds"] if "spellIds" in access else [s["spellId"] for s in access["spells"]]
        cantrips = casting.get("cantripAccess", {}).get("spellIds", [])
        die = r["hitPointDie"]
        words = lambda ids: [i.replace("_", "-") for i in ids if i in usable]
        slots = [0, 0, 0, 0, 4] if name == "warlock" else HALF if name in ("paladin", "ranger") else SLOTS
        out[f"caster-{name}"] = {
            "content": True, "class": name, "level": LEVEL, "abilities": [10, 14, 14, 16, 16, 16],
            "maxHp": die + 2 + (LEVEL - 1) * (die // 2 + 1 + 2), "ac": 12, "weapon": "dagger",
            "speed": 40 if name == "ranger" else 30,  # Roving
            "saves": r["savingThrowProficiencies"], "features": [], "spells": words(leveled), "cantrips": words(cantrips), "slots": slots}
    return out
