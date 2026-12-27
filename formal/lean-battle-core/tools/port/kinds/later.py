"""What a spell does after it was cast."""
from core import Missing, load
from lean import lst, struct
from rule import Eff

LATER = load("later_turns.json")


def anchor(rule):
    """The effect on the caster that lasts as long as the spell, for what the caster has from it."""
    if rule.anchor is None:
        rule.anchor = Eff(rule.duration.need("operations"))
    rule.anchored = True
    return rule.anchor


def parts(effect):
    """The effects of an operation, one by one."""
    if effect.kind in ("composite", "composite_ongoing"):
        return [p for e in effect["effects"] for p in parts(e)]
    return [effect]


def phase(node, rule, single=False, lasts=False):
    """(targets, shared, instructions) of an attack or a save that comes later. It leaves nothing behind that lasts
    longer than the turn."""
    if node.kind == "damage":
        from rule import Place
        place = Place(rule)
        rule.record.map("effect", node, place)
        before, damage, after = place.close()
        if rule.slots and damage and "slot" in damage:
            rule.by_slot = True
        return ".creatures 1", [], before + [damage] * bool(damage) + after
    if node.kind not in ("attack_roll", "save_gate"):
        raise Missing(f"later:{node.kind}")
    before = len(rule.effects)
    rule.single = single
    try:
        done = rule.record.map("phase", node, rule)
    finally:
        rule.single = False
    if done is None:
        return None
    late = range(before, len(rule.effects))
    if any(rule.effects[k][0].expiry != ".endOfTurn" and not lasts for k in late) or rule.repeats:
        raise Missing("later:an effect that lasts")
    if late:
        # The effect on the caster comes first: see `ongoing_effect`.
        for k in reversed(late):
            done = (done[0], [t.replace(f"§{k}§", f"§{k + 1}§") for t in done[1]], [t.replace(f"§{k}§", f"§{k + 1}§") for t in done[2]])
    if rule.slots and any("slot" in t for t in done[1] + done[2]):
        rule.by_slot = True
    return done


def is_move(effect):
    if effect.kind != "reposition_attachment":
        return False
    record = effect.record
    record.ignored["effect:reposition_attachment"] = "places are not part of the model: the caller moves the area"
    record.close(effect)
    return True


def add_action(rule, name, cost, done, later, requires=()):
    """An action for whoever has the spell going."""
    targeting, shared, body = done
    marks = None
    if later:
        # "On your later turns": the turn of casting sets the mark.
        rule.turn_mark = f"{{ id := {rule.record.base + rule.block} }}"
        marks = f"[{rule.turn_mark}]"
    if any(n == name for n, _, _ in rule.derived):
        raise Missing(f"later:two actions {name}")
    rule.derived.append((name, "ActionSpec", {
        "magic": rule.after_magic, "requires": "[.hasEffect §0§.id]", "cost": struct({"budget": struct(cost), "marks": marks}),
        "targeting": targeting, "targetRequires": lst(requires) if requires else None,
        "shared": lst(shared) if shared else None, "body": lst(body)}))
    rule.anchored = True
