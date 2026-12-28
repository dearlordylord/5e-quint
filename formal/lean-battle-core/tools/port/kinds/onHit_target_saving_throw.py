"""A save on a hit, as data. It is said in the form that the prose has (`prose/shapes.on_save`), so both readings give the same Lean text."""
from core import Missing, Node, maps
from prose.shapes import Setting, ignore, on_save

DAYS = "what happens after a day or a Long Rest is not part of a battle"


def minutes(node):
    return {"kind": node["unit"] + "s", node["unit"] + "s": node["amount"]}


def failing(node, monster):
    """The nodes for a failure, and those for a second one."""
    kind = node.kind
    if kind == "apply_condition":
        return [{"kind": kind, "condition": node["condition"], "expiresAt": {"kind": node["expiresAt"].kind}}], None
    if kind == "apply_condition_for_duration":
        held = node["whileAffected"]
        held.want("endsEarlyOn", "any_damage")
        return [{"kind": "conditions", "conditions": [node["condition"]], "expiresAt": minutes(node["duration"]),
                 "with": {"condition": held["condition"], "endsOn": ["target_takes_damage"]}}], None
    if kind == "apply_condition_until_repeated_save":
        second = node["onSecondFailure"]
        return ([{"kind": "conditions", "conditions": [node["condition"]], "repeatOnce": {"at": node["repeatsSaveAt"].kind}}],
                [{"kind": "conditions", "conditions": [second["condition"]], "expiresAt": minutes(second["duration"])}])
    if kind == "apply_condition_until_timed_save":
        node.record.close(node["repeatsSaveEvery"]), node.record.close(node["onSubsequentFailure"]), node.record.close(node["whileAffected"])
        if node["repeatsSaveEvery"]["unit"] != "hour":
            raise Missing("repeat:a save after some time within a battle")
        ignore(node.record, "after hours", DAYS)
        return [{"kind": "conditions", "conditions": [node["condition"]], "expiresAt": {"kind": "hours", "hours": node["repeatsSaveEvery"]["amount"]}}], None
    if kind == "apply_condition_until_end_turn_save":
        held, lasts = node["whileAffected"], []
        if node["duration"]["unit"] != "minute" or node["repeatsSaveAt"].kind != "target_each_turn_end":
            raise Missing(f"onHit:target_saving_throw({kind}, otherwise)")
        if "turnStartDamage" in held:
            hurt = held["turnStartDamage"]
            hurt["amount"], hurt["damageType"]
            lasts.append({"kind": "damage", "at": "target_turn_start", **hurt.raw})
        return [{"kind": "conditions", "conditions": [node["condition"]], "whileItLasts": lasts, "preventsHitPointRegain": held.get("preventsHitPointRegain", False),
                 "repeatSave": {"at": "target_turn_end", "succeedsAfterMinutes": node["duration"]["amount"]}}], None
    if kind == "receive_wound":
        raise Missing("onHit:a wound", "Hit Points lost at each start of a turn, without a damage type, until somebody uses an action and a check, "
                      "or a spell heals; one wound for each creature")
    raise Missing(f"onHit:target_saving_throw({kind})")


@maps("onHit", "target_saving_throw")
def target_saving_throw(node, riders, after, monster):
    fails, second = failing(node["onFail"], monster)
    save = {"kind": "save", "ability": node["ability"], "dc": {"kind": "fixed", "dc": node["dc"]}, "onFail": fails, "onSuccess": [{"kind": "none"}]}
    if second:
        save["onSecondFail"] = second
    if "onFailByFiveOrMore" in node:
        save["byFiveOrMore"] = failing(node["onFailByFiveOrMore"], monster)[0]
    if "elvesAreUnaffected" in node:
        node.want("elvesAreUnaffected", True)
        save["exceptTags"] = ["elf"]
    if "unaffectedCreatureTypes" in node:
        save["exceptTypes"] = node["unaffectedCreatureTypes"]
    on_save(Node(save, "", node.record), riders, after, monster)


@maps("onHit", "apply_condition_until_long_rest_save")
def until_long_rest(node, riders, after, monster):
    """The Otyugh's disease: nothing but the condition happens before a Long Rest."""
    if node["savesAt"].kind != "target_finishes_long_rest":
        raise Missing(f"repeat:{node['savesAt'].kind}")
    node["ability"], node["dc"], node.record.close(node["onFail"])
    ignore(node.record, "after hours", DAYS)
    at = Setting(monster, "actions")
    after.append(([at.apply(at.effect({"expiry": ".never", "conditions": f"[.{node['condition']}]"}))], None))
