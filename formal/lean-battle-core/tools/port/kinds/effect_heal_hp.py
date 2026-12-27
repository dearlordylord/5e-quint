"""Healing. Each target gets dice of its own."""
from core import Missing, maps


@maps("effect", "heal_hp")
def heal_hp(node, place):
    who = node.want("target", "target_creature", "self")
    if who == "self" and getattr(node["amount"], "kind", None) == "linked":
        return drain(node, place)
    if who == "self" and place.rule.targeting not in (None, ".self") and place.guard:
        raise Missing("effect:heal_hp(source)", "heals the source, not the target")
    if isinstance(node.raw["amount"], str):
        raise Missing(f"amount:{node['amount']}")
    if node["amount"].kind == "resource_spent":
        return spend(node, place.rule, place)
    dice, sides, bonus = node.record.try_map("amount", node["amount"], place.rule)
    place.op(f".heal (.dice {dice} {sides}) {bonus or '(.flat 0)'}")


def spend(node, rule, place):
    """"Restore a number of Hit Points up to the maximum amount remaining in the pool": the number is chosen, and it is
    the price. So there is a use for each number."""
    if not rule.resource or rule.resource[1] != 1:
        raise Missing("amount:resource_spent(without a pool)")
    # 5 for a level, and nobody is above level 20.
    x = rule.choose("Nat", [(str(n), str(n)) for n in range(1, 101)])
    rule.resource = (rule.resource[0], x)
    place.op(f".heal (.dice (.flat 0) 1) (.flat {x})")


def drain(node, place):
    """"You regain Hit Points equal to half the amount of damage dealt": a consequence for the caster, told when the damage is done."""
    link, rule = node["amount"]["link"], place.rule
    link.want("scale", "half")
    if link.kind != "damage_dealt":
        raise Missing(f"amount:linked({link.kind})")
    if rule.slots:
        rule.by_slot = True
    place.op(f".deed (.announce {rule.tag()})", late=True)
    rule.derived.append(("drains", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": f"(.announced {rule.tag()})", "role": ".source", "aim": ".self", "forced": "true",
        "body": "[{ op := .deed .leech }]"}))
