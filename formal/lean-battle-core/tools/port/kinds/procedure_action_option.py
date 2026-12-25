"""Cunning Action and Nimble Escape: the choice between some actions as a Bonus Action."""
from core import Missing, maps
from kinds.standard_actions import bodies
from lean import where


@maps("procedure", "action_option")
def action_option(node, monster, entry, place):
    record, out = node.record, monster.out
    if place != "bonusActions":
        raise Missing(f"procedure:action_option({place})")
    node["name"]
    for i, (name, body) in enumerate(bodies(node["options"], record, out)):
        ident = monster.ident(18 + i)
        out.defs.append(where(f"{name} : ActionSpec", {
            "id": f"⟨{ident}⟩", "magic": ".mundane", "requires": f"[.hasFeature ⟨{monster.ident(0)}⟩]",
            "cost": "{ budget := { bonusActions := 1 } }", "targeting": ".self", "body": body}))
        out.actions.append(name)
        out.verbs.append((f"srd-{record.word}.bonus-{name}", "action", ident))
