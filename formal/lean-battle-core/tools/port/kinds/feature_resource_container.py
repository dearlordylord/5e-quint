"""A pool of uses, and the list of what they buy. Each entry is a record of its own that brings the pool."""
from core import Missing, maps
from kinds.standard_actions import DASH, DISENGAGE
from kinds.uses_use_count import number
from lean import where


@maps("feature", "resource_container")
def resource_container(node, out):
    options = node["optionSet"]
    if any("battleExecution" in o for o in options["initialOptions"]):
        return focus(node, out)
    if any(set(o.raw) != {"id", "displayName"} for o in options["initialOptions"]):
        raise Missing("feature:resource_container(options with rules)", "the options say what they do in the container")
    record = node.record
    for key in ("optionSet", "resource", "effectSaveDc"):
        record.close(node[key])
    record.ignored["feature:resource_container"] = "each use is a record of its own"


DODGE = "[{ op := .applyEffect Dodge.effect .source }]"
BODIES = {"disengage": DISENGAGE, "dash": DASH, "dodge": DODGE}


def focus(node, out):
    """Monk's Focus: Patient Defense and Step of the Wind, each for free or for a point and then with more."""
    record, base = node.record, node.record.base
    options = node["optionSet"]
    node["resource"].kind, options["choiceKey"], options["timing"], node["resetCadence"].kind
    record.close(node["effectSaveDc"])
    record.ignored["resource_container.effectSaveDc"] = "the records of the features that use it say it again"
    out.imports |= {"Dnd.Features.Opportunity", "Dnd.Features.Dodge"}
    out.borrow("Opportunity.disengaged"), out.borrow("Dodge.effect")
    record.cut("Dash with another Speed than walking")
    n = 0
    for o in options["initialOptions"]:
        does, word = o["battleExecution"], o["id"].removeprefix("monk_").replace("_", "-")
        o["displayName"]
        if does.kind == "bonus_action_unarmed_strike_sequence":
            record.cut("Flurry of Blows")
            record.close(does)
            continue
        if does.kind not in ("bonus_action_defensive_modes", "bonus_action_mobility_modes"):
            raise Missing(f"feature:resource_container({does.kind})")
        if "jumpDistanceMultiplier" in does:
            record.close(does["jumpDistanceMultiplier"])
            record.ignored["monk:jump distance"] = "the caller counts the steps"
        points = does["focusPointCost"]
        for name, actions, price in (("", [does["freeAction"]], ""), ("-focus", does["focusActions"], f", resource := some (⟨{base}⟩, {points})")):
            lean = "".join(p.title() for p in (word + name).split("-"))
            out.defs.append(where(f"use{lean} : ActionSpec", {
                "id": f"⟨{base + n}⟩", "magic": ".mundane", "requires": f"[.hasFeature ⟨{base}⟩]", "cost": f"{{ budget := {{ bonusActions := 1 }}{price} }}",
                "targeting": ".self", "body": " ++ ".join(BODIES[a] for a in actions)}))
            out.actions.append(f"use{lean}")
            out.verbs.append((f"srd-{record.word}/{word}{name}", "action", base + n))
            n += 1
    out.grants.append((f"srd-{record.word}", f"fun c => sharing ⟨{base}⟩ ⟨{base}⟩ ({number(node['resource']['cap'])}) c"))
