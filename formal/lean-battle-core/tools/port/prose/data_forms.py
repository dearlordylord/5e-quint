"""What production writes as data, in the form that the parser gives for the same sentence. For `compare.py` only."""
import re

WHEN = {"source_is_bloodied": "source_bloodied", "target_is_bloodied": "target_bloodied", "target_is_grappled_by_source": "target_grappled_by_source",
        "target_is_missing_hit_points": "target_hurt", "first_round_of_combat": "first_round"}
LIMBS = {"one": 1, "both": 1, "all": 1, "two": 2, "three": 3, "four": 4, "ten": 10}


def held_by(text):
    """"from one of two claws" is two creatures, "from both claws" is one."""
    m = re.match(r"from one of (\w+) ", text)
    return LIMBS[m[1]] if m else 1


def sized(h, *nodes):
    return {"kind": "if_target_size_at_most", "maxCreatureSize": h["maxCreatureSize"], "effects": list(nodes)} if "maxCreatureSize" in h else nodes[0]


def condition(h):
    if h.get("preventsHitPointRegain"):
        return {"kind": "conditions", "conditions": [h["condition"]], "expiresAt": h["expiresAt"], "whileItLasts": [{"kind": "no_healing"}]}
    return {k: v for k, v in h.items() if k in ("kind", "condition", "expiresAt")}


def failed(f):
    """(nodes after a failure, nodes after a second one)"""
    one = {"kind": "conditions", "conditions": [f.get("condition")]}
    if f["kind"] == "apply_condition":
        return [condition(f)], None
    if f["kind"] == "apply_condition_until_repeated_save":
        s, t = f["onSecondFailure"], f["onSecondFailure"]["duration"]
        return ([{**one, "repeatOnce": {"at": f["repeatsSaveAt"]["kind"]}}],
                [{"kind": "conditions", "conditions": [s["condition"]], "expiresAt": {"kind": t["unit"] + "s", t["unit"] + "s": t["amount"]}}])
    if f["kind"] == "apply_condition_until_end_turn_save":
        w, lasts = f["whileAffected"], []
        if w.get("preventsHitPointRegain"):
            lasts.append({"kind": "no_healing"})
        if "turnStartDamage" in w:
            lasts.append({"kind": "damage", **w["turnStartDamage"], "at": "target_turn_start"})
        at = {"target_each_turn_end": "target_turn_end"}[f["repeatsSaveAt"]["kind"]]
        return [{**one, "whileItLasts": lasts, "repeatSave": {"at": at, "succeedsAfterMinutes": f["duration"]["amount"]}}], None
    return [f], None


def on_hit(h, name_of):
    """The nodes of the parser for one node of production, and how many creatures it holds."""
    kind = h["kind"]
    if kind == "damage":
        return [{k: v for k, v in h.items() if k != "resistanceNotGrantedBy"}]
    if kind == "apply_condition":
        return [condition(h)]
    if kind == "damage_with_alternative":
        when = h["alternative"]["when"]
        said = {"kind": "source_charged", "feet": when["minimumMovementFeet"]} if "minimumMovementFeet" in when else {"kind": WHEN[when["kind"]]}
        return [{"kind": "damage_unless", "amount": h["amount"], "damageType": h["damageType"], "when": said, "otherwise": h["alternative"]["amount"]}]
    if kind == "straight_movement_rider" and "grantedAttackProcedureOrdinal" not in h:
        effects = [{"kind": "damage", **h["extraDamage"]}] if "extraDamage" in h else []
        return [{"kind": "if_charged", "feet": h["minimumMovementFeet"], "maxCreatureSize": h["maxCreatureSize"],
                 "effects": effects + [{"kind": "apply_condition", "condition": h["condition"]}]}]
    if kind == "grapple_target" and "smothering" not in h:
        held = {"kind": "conditions", "conditions": ["grappled"] + [h[k] for k in ("conditionWhileGrappled",) if k in h], "escapeDc": h["escapeDc"], "holds": h["creatureLimit"]}
        if "barredProcedureOrdinal" in h:
            held["whileItLasts"] = [{"kind": "not_a_target_of", "attack": name_of[h["barredProcedureOrdinal"]]}]
        if "escapeCheckRollMode" in h:
            held["escapeMode"] = h["escapeCheckRollMode"]
        return [sized(h, held)]
    if kind == "forced_movement":
        side = {"straight_toward_source": "toward", "straight_away_from_source": "away"}[h["direction"]]
        return [sized(h, {"kind": kind, "direction": side, "feet": h["distance"]["feet"]})]
    if kind == "next_attack_roll_advantage":
        whose = {"rolls_by_source": {"by": "source"}, "rolls_against_target": {"against": "target"}}[h["appliesTo"]]
        return [{"kind": "next_attack_roll", **whose, "mode": "advantage", "expiresAt": h["expiresAt"]}]
    if kind == "next_attack_roll_disadvantage":
        return [{"kind": "next_attack_roll", "by": "target", "mode": "disadvantage", "expiresAt": h["expiresAt"]}]
    if kind == "prevent_reactions":
        return [{"kind": "cannot_use", "counters": ["reaction"], "expiresAt": h["expiresAt"]}]
    if kind == "decrease_speed":
        return [{"kind": "speed", "change": -h["feet"], "expiresAt": h["expiresAt"]}]
    if kind == "start_burning":
        return [] if h.get("creaturesAreUnaffected") else [{"kind": "burning"}]
    if kind == "decrease_hit_point_maximum_by_damage_taken" and "damageType" in h:
        return [{"kind": "decrease_hit_point_maximum", "byDamageOf": h["damageType"]}]
    if kind == "damage_of_chosen_resistance_type":
        return [{"kind": "damage", "amount": h["amount"], "damageType": {"kind": "chosen_with_the_stat_block"}}]
    if kind == "target_saving_throw":
        fails, second = failed(h["onFail"])
        out = {"kind": "save", "ability": h["ability"], "dc": {"kind": "fixed", "dc": h["dc"]}, "onFail": fails, "onSuccess": [{"kind": "none"}]}
        out.update({k: v for k, v in (("onSecondFail", second), ("exceptTypes", h.get("unaffectedCreatureTypes")),
                                      ("exceptTags", ["elf"] if h.get("elvesAreUnaffected") else None), ("byFiveOrMore", h.get("onFailByFiveOrMore"))) if v})
        return [out]
    return [h]


def flat(nodes):
    """One node for each condition and for each thing that asks for a size, because both sides may bundle them. In a fixed order."""
    out = []
    for h in nodes:
        if h["kind"] == "if_target_size_at_most":
            out += [{**x, "maxCreatureSize": h["maxCreatureSize"]} for x in flat(h["effects"])]
        elif h["kind"] == "apply_condition_if_target_size_at_most":
            out.append({**h, "kind": "apply_condition"})
        elif h["kind"] == "conditions" and set(h) == {"kind", "conditions", "expiresAt"}:
            out += [{"kind": "apply_condition", "condition": c, "expiresAt": h["expiresAt"]} for c in h["conditions"]]
        elif h["kind"] == "conditions" and "escapeDc" in h:
            h = {k: v for k, v in h.items() if k != "heldBy"} | {"holds": held_by(h["heldBy"]) if "heldBy" in h else h.get("holds", 1)}
            out.append(h)
        elif h["kind"] != "ignored":
            out.append(h)
    return sorted(out, key=lambda h: (h["kind"] != "damage", h["kind"], str(h.get("condition"))))


def both(have, got, name_of):
    """The two procedures with their attacks in one form."""
    have, got = dict(have), dict(got)
    if "onHit" in have:
        have["onHit"] = flat([n for h in have["onHit"] for n in on_hit(h, name_of)])
    if "onHit" in got:
        got["onHit"] = flat(got["onHit"])
    if isinstance(have.get("advantageWhen"), str):
        have["advantageWhen"] = {"kind": WHEN[have["advantageWhen"]]}
    return have, got
