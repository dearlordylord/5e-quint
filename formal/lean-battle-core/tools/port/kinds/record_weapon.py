"""A weapon as attack 0 of a sheet, one word for each way to use it."""
from core import Missing, maps
from kinds.damage_type import damage_type
from lean import lst, struct


@maps("record", "weapon")
def weapon(node, out):
    record = node.record
    dice, sides, type_ = damage(node["damage"])
    ranged = node.want("usage", "melee", "ranged") == "ranged"
    abilities, more, needs = ["dex" if ranged else "str"], [], None
    tags = [".ranged"] if ranged else []
    for p in node.get("properties", []):
        tag = {"finesse": ".finesse", "light": ".light", "heavy": ".heavy", "two_handed": ".twoHanded", "loading": ".loading"}.get(p.kind)
        tags += [tag] if tag else []
        result = record.map("property", p, ranged)
        if p.kind == "finesse":
            abilities = ["str", "dex"]
        elif p.kind == "versatile" and result:
            more.append(("two-handed", result))
        elif p.kind == "heavy":
            needs = "dex" if ranged else "str"
    if record.raw.get("weaponCategory", record.raw.get("category")) == "simple":
        tags.append(".simple")
    if "masteryUnitId" in record.raw:
        tags.append(f".mastery {record.ids[record.raw['masteryUnitId']][0]}")
    ways = [(None, (dice, sides, type_))] + more
    for ability in abilities:
        for word, (n, s, t) in ways:
            name = "/".join(x for x in [ability if len(abilities) > 1 else None, word] if x)
            # Without dice the second number is what it does.
            fixed = None if n else f"some ({s} + abilityMod c.abilities.{ability})"
            term = "{ c with weapon := " + struct({"diceCount": n, "diceSides": s if n else 1, "flat": fixed, "ability": f".{ability}", "damageType": t, "tags": lst(tags) if tags else None}) + " }"
            if needs:
                term = f"if 13 ≤ c.abilities.{needs} then {term} else c"
            out.grants.append((f"srd-{record.word}" + (f"/{name}" if name else ""), f"fun c => {term}"))


def damage(node):
    if node.kind == "flat":
        return 0, node["amount"], damage_type(node["damageType"], None)
    return node["dice"], node["dieSize"], damage_type(node["damageType"], None)
