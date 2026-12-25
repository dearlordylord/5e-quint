"""Another ability score. On the sheet, or as long as an effect lasts. Constitution also changes the Hit Points.
Dexterity, and with Unarmored Defense another one, changes the Armor Class. The sheet does not say how, so there is a
word for a sheet with Unarmored Defense."""
from core import Missing, maps

# Which ability besides Dexterity counts for the Armor Class of whoever has this.
UNARMORED = {"barbarian": "con", "monk": "wis"}


def change(place, ability, new):
    if ability in place.scores:
        raise Missing(f"sheet:score({ability})", "two changes of one score")
    place.scores[ability] = new


def finish(place):
    """The changes of the sheet: one term for all scores."""
    if not place.scores:
        return
    changes = place.changes
    changes["abilities"] = "{ c.abilities with " + ", ".join(f"{a} := {n}" for a, n in place.scores.items()) + " }"
    def more(a):
        return f"(abilityMod {place.scores[a]} - abilityMod c.abilities.{a})"
    if "con" in place.scores:
        changes["maxHp"] = f"c.maxHp + (c.level * {more('con')}).toNat"
        changes["hp"] = f"c.hp + (c.level * {more('con')}).toNat"
    own = UNARMORED.get(place.record.raw.get("className"))
    armor = [a for a in place.scores if a in ("dex", own)]
    if armor:
        if place.record.kind != "class_feature":
            raise Missing(f"sheet:score({armor[0]})", "the Armor Class depends on it")
        place.unarmored = "(c.armorClass + " + " + ".join(more(a) for a in armor) + ").toNat"
        if "dex" in armor:
            place.only_unarmored = True
            place.record.cut("a higher Dexterity in armor")


@maps("effect", "set_ability_score")
def set_ability_score(node, place):
    node.want("mode", "floor")
    a, value = node["ability"], node["value"]
    if not getattr(place, "passive", False):
        if a in ("dex", "con"):
            raise Missing("effect:ability score for a while", "Hit Points or Armor Class depend on it")
        place.effect("score").scores = f"{{ PerAbility.all 0 with {a} := {value} }}"
        return
    change(place, a, f"(max {value} c.abilities.{a})")


@maps("effect", "modify_ability_score")
def modify_ability_score(node, place):
    if not getattr(place, "passive", False):
        raise Missing("effect:ability score for a while")
    change(place, node["ability"], f"(min {node['maximum']} (c.abilities.{node['ability']} + {node['delta']}))")
