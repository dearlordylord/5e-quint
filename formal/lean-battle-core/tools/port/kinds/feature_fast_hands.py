"""SRD "Fast Hands": a Bonus Action for a check with Thieves' Tools or a pocket, or for an object."""
from core import Missing, maps


@maps("feature", "bonus_action_delegated_standard_actions")
def fast_hands(node, out):
    record, base = out.record, out.record.base
    hands, use = node["sleightOfHand"], node["objectUse"]
    if node["activationCost"].kind != "bonus_action" or (hands["abilityCheck"]["ability"], hands["abilityCheck"]["skill"]) != ("dex", "sleight_of_hand"):
        raise Missing("fast_hands:shape")
    hands["operations"]
    for a in use["actions"]:
        if a["action"] == "magic":
            a.want("restrictedTo", "magic_item_requires_magic_action")
            record.cut("using a magic item that asks for the Magic action")
        elif a["action"] != "utilize":
            raise Missing(f"fast_hands:{a['action']}")
    record.ignored["fast_hands:objects"] = "locks, traps, pockets and other objects are not part of the model: the action costs its price, and the caller knows the rest"
    out.actions.append(f"{{ id := ⟨{base}⟩, magic := .mundane, requires := [.hasFeature ⟨{base}⟩], cost := {{ budget := {{ bonusActions := 1 }} }}, targeting := .self, body := [] }}")
    out.verbs.append((f"srd-{record.word}", "action", base))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))
