"""Critical Hits on more numbers, and none at all against whoever wears Adamantine Armor."""
from core import Missing, load, maps
from rule import Duration, Eff

DIRECTIONS = load("directions.json")


@maps("effect", "modify_crit_range")
def modify_crit_range(node, place):
    node.want("attackRollFilter", "weapon_or_unarmed_strike")
    place.effect("critical").put("modifiers", f"{{ of := [.strike], critFrom := {node['threshold']} }}")


@maps("effect", "suppress_incoming_critical_hit")
def suppress(node, place):
    place.effect("critical").once("noCrit", "1")


@maps("effect", "suppress_condition_benefit")
def suppress_condition_benefit(node, place):
    """"It can't benefit from the Invisible condition": as with an immunity to it, the condition stays and does nothing."""
    if node["condition"] != "invisible":
        raise Missing("effect:suppress_condition_benefit")
    known = DIRECTIONS.get(node.record.id, {}).get("unseen")
    if known:
        eff = Eff(Duration(known))
        eff.put("conditionImmunities", ".invisible")
        place.lasting(eff)
        return
    place.effect("seen").put("conditionImmunities", ".invisible")


@maps("effect", "emit_dim_illumination_until_end_of_caster_next_turn", "emit_dim_illumination", "emit_bright_illumination")
def light(node, place):
    node["radiusFeet"]
    node.record.ignored["effect:illumination"] = "light and sight are caller facts"
