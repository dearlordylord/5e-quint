"""`activation`: something that is used with an action or a Bonus Action, often with limited uses."""
from core import Missing, load, maps
from kinds.duration_timed import turns
from rule import CASTERS, Duration, Rule

DIRECTIONS = load("directions.json")


@maps("feature", "activation")
def activation(node, out):
    record = node.record
    if getattr(node["activationCost"], "kind", None) == "free":
        from kinds.feature_attack_action import free_choice
        return free_choice(node, out)
    if getattr(node["activationCost"], "kind", None) == "reaction" and "grant_extra_action" in str(node.raw["phases"]):
        from kinds.feature_attack_action import retaliation
        return retaliation(node, out)
    n = len(out.rules)
    rule = Rule(record, word=record.word) if n == 0 else Rule(record, f"use{n + 1}", f"{record.word}.{n + 1}", 100 * n)
    if "condition" in node:
        if record.map("condition", node["condition"]):
            raise Missing("condition:armor(something to do)", "an action that asks for no armor")
    if isinstance(node["activationCost"], str):
        plain(node, rule)
    else:
        record.map("casting", node["activationCost"], rule)
    if record.outside:
        return
    if "duration" in node:
        rule.duration = record.map("duration", node["duration"], rule) or rule.duration
        rule.concentration = rule.duration.concentration
    elif "lasts" in DIRECTIONS.get(record.id, {}):
        # The record does not say how long it lasts. The SRD text does.
        rule.duration = Duration(DIRECTIONS[record.id]["lasts"])
        record.cut(DIRECTIONS[record.id]["cut"])
    if "ongoingFeature" in node:
        ongoing(node["ongoingFeature"], rule)
    if "resource" in node:
        record.map("uses", node["resource"], rule)
    record.map("family", record.family(node) if getattr(node, "spawns", False) else node, rule)
    if getattr(record, "untranslated", False) and not record.casts:
        raise Missing("effect:grant_spell_access(spells without a translation)", "all it does is cast spells that are blocked")
    if record.casts:
        if rule.body or rule.concentration:
            raise Missing("effect:grant_spell_access(with something else)")
        item(record, out, rule)
        return
    rule.finish()
    out.add(rule)


def item(record, out, rule=None):
    """The spells of an item are one feature with one pool of charges."""
    uses = f"(some ({rule.resource[0]}, {rule.uses}))" if rule and rule.resource else "none"
    abilities = CASTERS if any(r.ability for r in record.casts) else [None]
    for i, a in enumerate(abilities):
        own = f".learn ⟨{record.base + i}⟩" if a else ""
        for r in record.casts:
            if r.pool:
                own += f".learn ⟨{record.base + 3}⟩ (some ({r.charges[0]}, {r.pool}))"
        out.grants.append((f"srd-{record.word}" + (f".{a}" if a else ""), f"fun c => (c.learn ⟨{record.base + 3}⟩ {uses}){own}"))
    for r in record.casts:
        if r.charges and not r.pool:
            r.charges = (rule.resource[0] if rule and rule.resource else None, *r.charges[1:])
            if r.charges[0] is None:
                raise Missing("effect:grant_spell_access(charges without a pool)")
        out.add(r)
    record.casts = []


def plain(node, rule):
    word = node["activationCost"]
    if word not in ("action", "bonus_action"):
        raise Missing(f"casting:{word}")
    rule.cost = {"actions" if word == "action" else "bonusActions": 1}


def ongoing(node, rule):
    """A feature that lasts: a fixed time, or until some boundary of a turn."""
    life = node["lifecycle"]
    if life.kind != "fixed_duration" or set(node.raw) != {"activationTiming", "lifecycle"} or \
            not set(life.raw) <= {"kind", "duration", "earlyEndConditions", "endsAtWill"}:
        raise Missing("field:mechanics.ongoingFeature")
    node.want("activationTiming", "activation_cost")
    ends = []
    for c in life.get("earlyEndConditions", []):
        if c != "incapacitated":
            raise Missing(f"ongoing:ends when {c}")
        # Whoever drops to 0 Hit Points is Unconscious, and so Incapacitated.
        ends = [".incapacitated", ".downed"]
    if "endsAtWill" in life:
        life.want("endsAtWill", "no_action")
        node.record.cut("ending it at will")
    rule.duration = Duration(turns(life["duration"], node.record), ends_on=ends)
