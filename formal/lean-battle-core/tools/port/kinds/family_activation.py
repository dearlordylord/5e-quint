"""`activation` and `triggered_reaction`: phases that run when it is used."""
from core import Missing, maps
from kinds import later
from lean import lst


@maps("family", "activation", "triggered_reaction")
def activation(node, rule):
    record = node.record
    for phase in node.get("phases", []):
        done = record.map("phase", phase, rule)
        if done:
            add_phase(rule, *done)
    if "repeatAttack" in node:
        repeat_attack(node["repeatAttack"], rule)


def add_phase(rule, targeting, shared, body):
    """The first phase that does something chooses the targets. A second one needs the same."""
    if not body and not shared:
        rule.targeting = rule.targeting or targeting
        return
    if rule.body:
        if targeting == "burst":
            return burst(rule, shared, body)
        if targeting != rule.targeting or shared:
            raise Missing("phase:second target set", "a later phase acts on other creatures")
    rule.targeting = targeting
    rule.shared += shared
    rule.body += body


def burst(rule, shared, body):
    """"Hit or miss, the shard then explodes. The target and each creature within 5 feet of it": another roll, for others. The
    caller says who is near with the word `in-…`."""
    if rule.slots and any("slot" in t for t in shared + body):
        rule.by_slot = True
    rule.body.append(f"{{ op := .deed (.announce {rule.tag()}) }}")
    zone = "⟨" + rule.tag()[1:-1] + "⟩"
    rule.derived.append(("burst", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": f"(.announced {rule.tag()})", "role": ".source", "requires": None,
        "aim": f".each (.targetAnd (.inside {zone}))", "shared": lst(shared) if shared else None, "forced": "true", "body": lst(body)}))
    rule.facts.append(("in", ".inside"))


def repeat_attack(node, rule):
    """"Until the spell ends, you can make the attack again on each of your turns as a Magic action." """
    if node.kind != "on_caster_spends_action" or node["cost"].kind != "standard_action" or node["cost"]["action"] != "magic":
        raise Missing("field:mechanics.repeatAttack")
    if rule.effects or not rule.body:
        raise Missing("field:mechanics.repeatAttack(with an effect)")
    if rule.slots:
        rule.by_slot = True
    later.add_action(rule, "again", {"actions": 1}, (rule.targeting, [], list(rule.body)), False)
    # The effect on the caster says that the spell lasts, hit or miss.
    rule.body.insert(0, "{ op := " + rule.apply(later.anchor(rule), "source") + " }")
