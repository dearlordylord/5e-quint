"""Potions: a Bonus Action to drink one or to give it to somebody within 5 feet. One use is one potion."""
from core import Missing, maps
from rule import Place, Rule, packet


def start(node, out):
    record = node.record
    rule = Rule(record, word=record.word)
    record.map("casting", node["activationCost"], rule)
    rule.targeting = ".creatures 1"
    rule.resource, rule.uses = (f"⟨{record.base}⟩", 1), 1
    if node["recipient"].kind != "drink_or_administer":
        raise Missing(f"recipient:{node['recipient'].kind}")
    out.add(rule)
    return rule


@maps("feature", "consumable_healing")
def consumable_healing(node, out):
    rule = start(node, out)
    dice, sides, bonus = node.record.try_map("amount", node["amount"], rule)
    rule.body = [f"{{ op := .heal (.dice {dice} {sides}) {bonus or '(.flat 0)'} }}"]


@maps("feature", "consumable_effects")
def consumable_effects(node, out):
    rule = start(node, out)
    rule.duration = node.record.map("duration", node["duration"], rule) or rule.duration
    place = Place(rule)
    for effect in node["effects"]:
        node.record.map("effect", effect, place)
    before, damage, after = place.close()
    rule.body = before + ([damage] if damage else []) + after
    rule.finish()


@maps("feature", "consumable_restoration")
def consumable_restoration(node, out):
    """What it takes away at once. What it does to a rest or to a disease is outside of a battle."""
    rule, record = start(node, out), node.record
    place = Place(rule)
    for effect in node["effects"]:
        why = OUTSIDE.get(effect.kind)
        if why:
            record.ignored[f"consumable_restoration.{effect.kind}"] = why
            record.close(effect)
        else:
            record.map("effect", effect, place)
    rule.body = place.close()[0]
    rule.finish()


OUTSIDE = {
    "cure_magical_contagions": "a magical contagion takes days, so it is not part of a battle",
    "maximize_hit_point_dice": "Hit Point Dice are spent on a Short Rest, outside of a battle",
    "remove_exhaustion": "nothing in the model gives Exhaustion levels",
}


@maps("feature", "consumable_poison")
def consumable_poison(node, out):
    """Potion of Poison. The damage is not avoided by the save."""
    rule, record = start(node, out), node.record
    hurt, save = node["damage"], node["savingThrow"]
    fail = save["onFail"]
    if fail.kind != "apply_condition":
        raise Missing(f"feature:consumable_poison({fail.kind})")
    dice, sides, bonus = record.try_map("amount", hurt["amount"], rule)
    rule.duration = record.map("duration", fail["duration"], rule) or rule.duration
    place = Place(rule, guard="notSaved")
    place.effect("condition").put("conditions", f".{fail['condition']}")
    blow = packet(f".dice {dice} {sides}", f".fixed .{hurt['damageType']}", bonus)
    rule.body = [f"{{ op := .damage [{blow}] }}",
                 f"{{ op := .saveRoll .{save['ability']} {record.try_map('dc', save['dc'], rule)} }}"] + place.close()[0]
    rule.finish()
