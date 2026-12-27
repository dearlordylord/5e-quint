"""Advantage or Disadvantage on attack rolls and saves, as long as an effect lasts."""
from core import Missing, load, maps
from kinds.effect_modify_save_dc import own_spells
from kinds.rolls import check_abilities, seen_rolls, some_checks
from lean import lst, struct
from rule import Duration, Eff

DIRECTIONS = load("directions.json")
ABILITIES = ["str", "dex", "con", "int", "wis", "cha"]


@maps("effect", "modify_roll_advantage")
def modify_roll_advantage(node, place):
    if node["on"] == ["spell_attack_roll"]:
        own_spells(node)
        mode = {"advantage": "adv", "disadvantage": "dis"}[node["mode"]]
        place.effect("modify_roll_advantage").put("modifiers", f"{{ of := [.spellAttack], modes := {{ {mode} := 1 }} }}")
        return
    rolls = seen_rolls(node)
    if not rolls:
        node.record.close(node)
        return
    mode = node.want("mode", "advantage", "disadvantage")
    if "abilityFilter" in node and rolls != ["ability_check"]:
        raise Missing("effect:modify_roll_advantage(abilityFilter)")
    if "conditionFilter" in node and rolls == ["saving_throw"] and set(node.raw) <= {"kind", "mode", "on", "conditionFilter", "affects"}:
        if node.get("affects", "self_roll") != "self_roll":
            raise Missing("value:affects for saves")
        tags = lst([f".{c}" for c in node["conditionFilter"]])
        place.effect("modify_roll_advantage").put("saves", "{ against := %s, modes := { %s := 1 } }" % (tags, {"advantage": "adv", "disadvantage": "dis"}[mode]))
        return
    for key in ("conditionFilter", "spellSourceFilter", "predicate"):
        if key in node:
            raise Missing(f"effect:modify_roll_advantage({key})")
    if "expiresOn" in node or "count" in node:
        next_roll(node, place, rolls, mode)
        return
    affects = node.get("affects", None)
    eff = place.effect("modify_roll_advantage")
    for roll in rolls:
        if roll == "ability_check":
            if affects not in (None, "self_roll"):
                raise Missing(f"value:affects={affects} for ability checks")
            which = some_checks(node, place.rule)
            if which:
                which["modes"] = "{ %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[mode]
                eff.put("checks", struct(which))
            if which != {}:
                continue
            eff.check_mode(check_abilities(node, place.rule), mode)
        elif roll == "death_saving_throw":
            eff.once("deathModes", "{ %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[mode])
        elif roll == "saving_throw":
            if affects not in (None, "self_roll"):
                raise Missing(f"value:affects={affects} for saves")
            if "saveSourceFilter" in node:
                node["saveSourceFilter"].want("kind", "spell_or_other_magical_effect")
                eff.magic_mode(mode)
                continue
            abilities = node.get("saveAbilityFilter", ABILITIES)
            if not isinstance(abilities, list):
                eff.per_check("saveModes", check_abilities(node, place.rule, "saveAbilityFilter"), "{ %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[mode], "{}")
                continue
            eff.save_mode(abilities, mode)
        else:
            way = affects
            if way is None:
                # The record does not say whether it is about attacks by the bearer or against it.
                known = DIRECTIONS.get(node.record.id)
                if known is None:
                    raise Missing("value:affects", "the record does not say whose attack rolls")
                way = known["affects"]
                if "endsOn" in known and known["endsOn"] not in eff.ends_on:
                    eff.ends_on.append(known["endsOn"])
            eff.adv({"self_roll": "attackModes", "rolls_against_self": "defenseModes"}[way], mode)


def next_roll(node, place, rolls, mode):
    """Only the next attack roll before some turn boundary. The record gives a count and a word for the time,
    but not whose turn or whose roll it is."""
    known = DIRECTIONS.get(node.record.id, {})
    if rolls != ["attack_roll"] or node.get("count", None) != 1 or "expiry" not in known:
        raise Missing("effect:modify_roll_advantage(count)", "the next attack roll, before a time that the record leaves open")
    if getattr(node["expiresOn"], "kind", node["expiresOn"]) != known["expiresOn"]:
        raise Missing("value:modify_roll_advantage.expiresOn")
    eff = Eff(Duration(known["expiry"], ends_on=[known["endsOn"]]))
    eff.adv({"self_roll": "attackModes", "rolls_against_self": "defenseModes"}[known["affects"]], mode)
    place.lasting(eff)
