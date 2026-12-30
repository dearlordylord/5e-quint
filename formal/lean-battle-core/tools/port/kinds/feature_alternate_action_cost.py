"""Cunning Action."""
from core import Missing, maps
from kinds.standard_actions import bodies
from lean import where


@maps("feature", "alternate_action_cost")
def alternate_action_cost(node, out):
    record = node.record
    if node["from"].kind != "standard_action" or node["to"].kind != "bonus_action":
        raise Missing("feature:alternate_action_cost(cost)")
    for i, (name, body) in enumerate(bodies(node["from"]["actions"], record, out)):
        out.defs.append(where(f"{name} : ActionSpec", {
            "id": f"⟨{record.base + i}⟩", "magic": ".mundane", "requires": f"[.hasFeature ⟨{record.base}⟩]",
            "cost": "{ budget := { bonusActions := 1 } }", "targeting": ".self", "body": body}))
        out.actions.append(name)
        out.verbs.append((f"srd-{record.word}.{name}", "action", record.base + i))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{record.base}⟩"))
