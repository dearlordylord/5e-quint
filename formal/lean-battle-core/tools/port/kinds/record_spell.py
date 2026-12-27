"""A spell: casting time, duration, slots, and then what its family says."""
from core import Missing, maps
from kinds.effect_negate_named_effect import safe
from kinds.spawned import aftermath
from rule import Rule


def modes(value):
    """The options of a `choose_effect_mode` somewhere in the record."""
    if isinstance(value, dict):
        if value.get("kind") == "choose_effect_mode":
            return [o["id"] for o in value["options"]]
        if value.get("kind") == "compelled_target_next_turn":
            from kinds.effect_orders import WORDS
            return [w for w in WORDS if w in value["options"]]
        value = list(value.values())
    if isinstance(value, list):
        return next((m for m in map(modes, value) if m), None)
    return None


@maps("record", "spell")
def spell(node, out):
    options = modes(node.raw["mechanics"])
    if not options:
        return one(node, out)
    # A rule for each choice, with a word of its own. An item or a stat block would have to say which.
    if hasattr(out, "casting_name") and not out.every_choice:
        raise Missing("effect:choose_effect_mode(cast by something else)")
    for k, mode in enumerate(options):
        one(node, out, k, mode)


def one(node, out, k=None, mode=None):
    m = node["mechanics"]
    record = node.record
    # An item that casts it brings a name, the name of the item as part of the word, and maybe a DC.
    rule = Rule(record, getattr(out, "casting_name", "action"), getattr(out, "word", None))
    if mode:
        # One feature for all of them: whoever knows the spell can choose.
        rule = Rule(record, mode, record.word, 100 * k)
        rule.mode, rule.feature_base, rule.feature = mode, record.base, k == 0
    rule.dc = getattr(out, "dc", None)
    rule.level = m["level"]
    rule.school = m["school"]
    rule.verbal = m["components"]["v"] is True
    if rule.level > 0:
        rule.slots = list(range(rule.level, 10))
    record.map("casting", m["castingTime"], rule)
    if record.outside:
        return
    duration = record.map("duration", m["duration"], rule)
    if duration:
        rule.duration = duration
        rule.concentration = duration.concentration
    if rule.reaction and rule.slots:
        rule.slots = [rule.level]
        record.cut("casting it with a higher slot")
    record.map("family", m.record.family(m), rule)
    if "deathAftermath" in m:
        aftermath(m, rule)
    rule.finish()
    if not record.missing:
        safe(record, rule)
    out.add(rule)
