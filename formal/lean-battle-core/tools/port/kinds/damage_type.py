"""A damage type, or the choice of one when the rule is used."""
from core import Missing

ALL = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison",
       "psychic", "radiant", "slashing", "thunder"]


def damage_type(value, rule):
    if isinstance(value, str) and value in ALL:
        return f".{value}"
    if not isinstance(value, str) and value.kind == "hole":
        choice = value["value"]
        if choice.kind == "choice":
            options = choice["options"]
            return rule.choose("DamageType", [(o, f".{o}") for o in options])
        raise Missing(f"damageType:{choice.kind}")
    if not isinstance(value, str) and value.kind in ("choice_table", "same_table_choice_as"):
        return paired(value, rule)
    if value == "same_choice_as" or getattr(value, "kind", None) == "same_choice_as":
        # The ancestry of a Dragonborn is chosen once, with the species.
        species = rule.record.library.get(f"species_{rule.record.raw.get('species')}", {})
        table = species.get("draconicAncestry", {}).get("damageType", {})
        if table.get("kind") == "choice_table":
            return rule.choose("DamageType", [(o["id"].replace("_", "-"), f".{o['damageType']}") for o in table["options"]])
        raise Missing("damageType:same_choice_as")
    raise Missing(f"damageType:{value if isinstance(value, str) else value.kind}")


def paired(value, rule):
    """Fire Shield: one choice decides two damage types. `x` is the pair, in the order of the record."""
    tables = []

    def look(raw):
        if isinstance(raw, dict):
            if raw.get("holeId") == value["holeId"] and raw.get("kind") in ("choice_table", "same_table_choice_as"):
                tables.append(raw)
            for v in raw.values():
                look(v)
        elif isinstance(raw, list):
            for v in raw:
                look(v)
    look(value.record.raw)
    if len(tables) not in (1, 2) or len(tables) == 1 and value.kind != "same_table_choice_as":
        raise Missing("damageType:choice_table")
    [(o["id"], o["damageType"], o["displayName"]) for o in value["options"]]
    if len(tables) == 1:
        # The choice belongs to another feature of the class, such as the land of a druid, and is made with the sheet.
        return rule.choose("DamageType", [(o["id"].replace("_", "-"), f".{o['damageType']}") for o in tables[0]["options"]])
    first, second = ({o["id"]: o["damageType"] for o in t["options"]} for t in tables)
    rule.choose("DamageType × DamageType", [(k, f"(.{first[k]}, .{second[k]})") for k in first])
    return "x.1" if value.raw is tables[0] else "x.2"
