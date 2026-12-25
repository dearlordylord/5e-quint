"""Cantrips with a menu of small effects: marks, sparks, sounds. No battle of the model sees one of them."""
from core import maps


@maps("family", "minor_magic_effect_menu")
def minor_magic_effect_menu(node, rule):
    record = node.record
    record.close(node["effects"])
    node["nonInstantaneousEffectLimit"]
    record.ignored["effect:minor magic"] = "marks, sparks and trinkets are not part of the model"
    rule.targeting = ".self"


@maps("family", "modal_ongoing_effect")
def modal_ongoing_effect(node, rule):
    record = node.record
    for option in node["mode"]["options"]:
        option["displayName"], option["id"], option["effectDuration"]
        for effect in option.get("effects", []):
            if effect.kind != "modify_roll_advantage" or effect["on"] != ["ability_check"]:
                record.map("effect", effect, None)
            record.close(effect)
    record.close(node["concurrentEffectLimit"])
    record.map("attachment", node["attachment"], rule)
    record.ignored["effect:minor magic"] = "sounds, tremors and Charisma (Intimidation) checks are not part of the model"
    rule.targeting = ".self"
