"""Casting time: an action or a Bonus Action."""
from core import Missing, maps
from kinds import casting_after_hit


@maps("casting", "action")
def action(node, rule):
    rule.cost = {"actions": 1}


@maps("casting", "bonus_action")
def bonus_action(node, rule):
    if "trigger" in node:
        rule.hit = casting_after_hit.lean(casting_after_hit.occasions(node["trigger"]))
        rule.reaction = {"trigger": ".attackHit", "role": ".source", "aim": ".target"}
    if "action" in node:
        # "You can take the Dash action as a Bonus Action. When you do so, …"
        from kinds.standard_actions import DASH
        node.want("action", "dash")
        node.record.cut("Dash with another Speed than walking")
        rule.lead.append(DASH.strip("[]"))
    rule.cost = {"bonusActions": 1}


@maps("casting", "standard_action")
def standard_action(node, rule):
    """Magic items and class features: which action it is matters only to rules that forbid one of them."""
    if node["action"] not in ("magic", "utilize"):
        raise Missing(f"casting:standard_action({node['action']})")
    rule.cost = {"actions": 1}
    rule.magic_action = node["action"] == "magic"
