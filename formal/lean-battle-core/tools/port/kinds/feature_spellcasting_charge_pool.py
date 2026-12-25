"""An item that casts spells for charges, and one with an effect of its own for a charge. The older form had both as `activation`."""
from core import Missing, Node, maps
from kinds.effect_grant_spell_access import cast, printed_dc
from kinds.feature_activation import activation, item
from rule import Rule

DAWN = "rests and dawns are outside of a battle"


def pool(node, rule):
    record = node.record
    node["poolId"], record.close(node["recharge"])
    record.ignored.setdefault("*.pool.recharge", DAWN)
    record.map("uses", node, rule)


@maps("feature", "spellcasting_charge_pool")
def spellcasting_charge_pool(node, out):
    record = node.record
    rule = Rule(record, word=record.word)
    pool(node["pool"], rule)
    for c in node["castings"]:
        if record.map("condition", c["condition"]):
            raise Missing("condition:armor(something to do)", "an action that asks for no armor")
        levels, cost = c["castLevels"], c["chargeCost"]
        mode = {"minLevel": levels["minimum"], "maxLevel": levels["maximum"], "baseCharges": cost["atMinimumLevel"], "perLevelCharges": cost.get("perHigherLevel", 0)}
        if "areaOverride" in c:
            record.close(c["areaOverride"])
            record.ignored.setdefault("*.castings.areaOverride", "the caller names the creatures in an area")
        done = cast(record, c["spellId"], printed_dc(c["saveDc"]) if "saveDc" in c else None, Node(mode, "", record))
        if "allowedOptions" in c and done:
            only(done, c["allowedOptions"])
        elif "allowedOptions" in c:
            c["allowedOptions"]
    if not record.casts:
        raise Missing("effect:grant_spell_access(spells without a translation)", "all it does is cast spells that are blocked")
    item(record, out, rule)


def only(rule, words):
    """The wand knows some of the options of the spell."""
    if not rule.choice or not set(words) <= {w for w, _ in rule.choice[1]}:
        raise Missing("field:castings.allowedOptions", "options of the spell that are no choice in its translation")
    rule.choice = (rule.choice[0], [(w, t) for w, t in rule.choice[1] if w in words])


@maps("feature", "shared_charge_pool")
def shared_charge_pool(node, out):
    """Wand of Paralysis: one effect for one charge."""
    record = node.record
    if len(node["activations"]) != 1:
        raise Missing("feature:shared_charge_pool(several)")
    a, charges = node["activations"][0], node["pool"]
    a["activationId"], a["poolId"], charges["poolId"], a.want("chargeCost", 1), record.close(charges["recharge"])
    record.ignored.setdefault("*.pool.recharge", DAWN)
    phase = a["phase"]
    target, fail = phase["target"], phase["onFail"]
    if target.kind != "one_visible_creature_within_range" or phase.kind != "save_gate" or fail.kind != "apply_condition":
        raise Missing(f"phase:{phase.kind}({target.kind})")
    target["rangeFeet"]
    record.ignored.setdefault("*.phase.target", "range and sight are caller facts (`out-of-range`)")
    fields = {k: v for k, v in phase.raw.items() if k in ("kind", "ability", "dc")}
    phase["ability"], phase["dc"]     # the parts themselves are read below, as they stand in the record
    plain = {"kind": "apply_condition", "condition": fail["condition"]}
    if set(fail.raw) != {"kind", "condition", "duration", "repeatSave"}:
        raise Missing("field:shared_charge_pool.onFail")
    activation(record.family(Node({
        "family": "activation", "activationCost": a["activationCost"].raw, "condition": a["condition"].raw, "duration": fail["duration"].raw,
        "resource": {"kind": charges.kind, "cap": charges["cap"].raw},
        "phases": [{**fields, "attachment": {"kind": "hole", "value": {"kind": "target", "selection": {"mode": "one"}}}, "onFail": plain,
                    "onSuccess": {"kind": "none"}, "repeatSaves": [fail["repeatSave"].raw]}]}, "", record)), out)
