"""A condition, or several. What it does is a table of the model."""
from core import Missing, maps
from rule import Duration, Eff

# What the SRD says about these in its "Rules Glossary" is in `Dnd/Conditions.lean`.
CONDITIONS = ["blinded", "charmed", "deafened", "frightened", "grappled", "incapacitated", "invisible",
              "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"]


def condition_terms(value, rule):
    if isinstance(value, str):
        value = [value]
    if isinstance(value, list):
        for c in value:
            if c not in CONDITIONS:
                raise Missing(f"condition:{c}")
        return [f".{c}" for c in value]
    if value.kind == "choose":
        return [rule.choose("ConditionTag", [(c, f".{c}") for c in value["from"]])]
    raise Missing(f"condition:{value.kind}")


@maps("effect", "apply_condition")
def apply_condition(node, place):
    terms = condition_terms(node["condition"], place.rule)
    own = node.get("duration", "spell_duration")
    if terms == [".prone"]:
        # It stays until the creature stands up, whatever the duration of the spell is.
        place.op(".applyEffect prone .target")
        return
    if ".prone" in terms:
        raise Missing("condition:prone with others")
    if own == "spell_duration":
        place.effect("condition").put("conditions", *terms)
        if ".unconscious" in terms:
            # "When this condition ends, you remain Prone."
            place.op(".applyEffect prone .target", late=True)
        return
    eff = own_duration(own)
    eff.put("conditions", *terms)
    place.lasting(eff)


COUNTERS = {"action": ".action", "bonus_action": ".bonusAction", "reaction": ".reaction"}


@maps("effect", "restrict_action_usage")
def restrict_action_usage(node, place):
    """"While Poisoned in this way, the creature can't take an action": a part of the effect with the condition."""
    if set(node.raw) == {"kind", "actions"}:
        # As long as the effect of this place lasts.
        place.effect("restricted").put("bars", *[COUNTERS[a] for a in node["actions"]])
        return
    lasting = [x for what, x in place.before if what == "effect"]
    word = node.get("whileCondition", None)
    if not lasting or not word or lasting[-1].lists.get("conditions") != [f".{word}"] \
            or own_duration(node["duration"]).expiry != lasting[-1].expiry:
        raise Missing("effect:restrict_action_usage")
    lasting[-1].put("bars", *[COUNTERS[a] for a in node["actions"]])
    lasting[-1].bars_with = f"some .{word}"


def own_duration(word):
    """Turn boundaries. The end of a turn that goes on when the effect comes does not count (`Expiry`)."""
    known = {"end_of_caster_next_turn": ".endOfSource 1", "start_of_caster_next_turn": ".startOfSource 1",
             "current_turn": ".endOfTurn"}
    if word not in known:
        raise Missing(f"duration:{word if isinstance(word, str) else word.kind or 'object'}")
    return Eff(Duration(known[word]))
