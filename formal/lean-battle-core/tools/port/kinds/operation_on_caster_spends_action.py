"""Something that the caster can do while the spell lasts."""
from core import Missing, maps
from kinds import later
from kinds.standard_actions import DISENGAGE


@maps("operation", "on_caster_spends_action")
def on_caster_spends_action(trigger, op, place):
    rule, record = place.rule, trigger.record
    cost = trigger["cost"]
    if cost.kind == "bonus_action":
        price = {"bonusActions": 1}
    elif cost.kind == "standard_action" and cost["action"] == "magic":
        price = {"actions": 1}
    else:
        raise Missing(f"later:cost {cost.kind}")
    known = later.LATER.get(record.id, {})
    wait = trigger.get("laterTurnsOnly", False) or known.get("later", False)
    rest = [e for e in later.parts(op["effect"]) if not later.is_move(e)]
    if not rest:
        later.add_action(rule, "move", price, (".self", [], []), wait)
        rule.move = price, wait
        return
    if len(rest) != 1:
        raise Missing("later:several effects")
    if rest[0].kind == "take_standard_action":
        # "You can take the Disengage action as a Bonus Action for the spell's duration."
        rest[0].want("cost", "included_in_effect"), rest[0].want("action", "disengage")
        rule.modules.add("Dnd.Features.Opportunity"), rule.borrows.add("Opportunity.disengaged")
        later.add_action(rule, "disengage", price, (".self", [], [DISENGAGE[1:-1]]), wait)
        return
    done = later.phase(rest[0], rule)
    if done:
        later.add_action(rule, "again", price, done, wait)
