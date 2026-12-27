"""An action for a Bonus Action, as long as a spell lasts."""
from core import Missing, maps
from kinds.standard_actions import bodies


@maps("effect", "grant_alternate_action_cost")
def grant_alternate_action_cost(node, place):
    rule = place.rule
    if node["from"].kind != "standard_action" or node["to"].kind != "bonus_action" or node["from"]["actions"] != ["dash"]:
        raise Missing("effect:grant_alternate_action_cost(cost)")
    place.effect("alternate cost").keep = True
    for name, body in bodies(node["from"]["actions"], node.record, None):
        rule.derived.append((name, "ActionSpec", {
            "magic": ".mundane", "requires": "[.hasEffect §0§.id]", "cost": "{ budget := { bonusActions := 1 } }",
            "targeting": ".self", "body": body}))
