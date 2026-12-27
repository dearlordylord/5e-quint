"""Effects without a roll that decides about them."""
from core import Missing, maps
from kinds.feature_attack_action import spell_strike
from rule import Place


@maps("phase", "direct")
def direct(node, rule):
    record = node.record
    if rule.reaction:
        targeting = None
        record.map("attachment", node["attachment"], rule)
    else:
        targeting = record.map("attachment", node["attachment"], rule)
    rule.direct_cast_attachments.append(targeting)
    weapon_substitution = [e.kind for e in node.get("effects", [])] == ["make_weapon_attack"]
    if (rule.cast_targeting is not None or weapon_substitution) and any(
            attachment != targeting for attachment in rule.direct_cast_attachments):
        raise Missing("cast:conflicting-attachment")
    if not node.get("effects"):
        raise Missing("content:no effects", "the record says that something happens and not what")
    if [e.kind for e in node["effects"]] == ["make_weapon_attack"]:
        if rule.cast_targeting is not None and rule.cast_targeting != targeting:
            raise Missing("cast:conflicting-attachment")
        rule.cast_targeting = targeting
        return spell_strike(node["effects"][0], rule)
    if "occupantDispositionFilter" in node["attachment"]:
        return targeting and ward(node, rule)
    place = Place(rule)
    for effect in node.get("effects", []):
        record.map("effect", effect, place)
    if rule.hit:
        rule.alters += place.packets
        place.packets = []
    before, damage, after = place.close()
    return targeting, [], before + ([damage] if damage else []) + after


def ward(node, rule):
    """A place made by an item, where its bearer and the allies have a bonus. It hangs on an effect on the bearer."""
    area, place = node["attachment"], Place(rule)
    area.want("occupantDispositionFilter", "friendly_to_source")
    for effect in node["effects"]:
        node.record.map("effect", effect, place)
    eff = place._eff
    if place.before or place.after or place.packets or eff is None or set(eff.sums) - {"acBonus", "saveBonus"} or eff.saves or eff.fields or eff.lists:
        raise Missing("area:effects for friends")
    numbers = "".join(f", {k} := {f'.flat {v}' if k == 'saveBonus' else v}" for k, v in eff.sums.items())
    eff.sums = {}
    eff.put("auras", f"{{ zone := §here§, members := .alliesInside, awake := false{numbers} }}")
    rule.facts.append(("in", ".inside"))
    return ".self", [], ["{ op := " + rule.apply(eff, "source") + " }"]
