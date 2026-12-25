from core import maps
from kinds.effect_apply_condition import condition_terms


@maps("effect", "grant_condition_immunity")
def grant_condition_immunity(node, place):
    place.effect("grant_condition_immunity").put("conditionImmunities", *condition_terms(node["condition"], place.rule))
