"""Dash and Disengage for another price."""
from core import Missing

DASH = "[{ op := .gain .movement (.speed .walk) }]"
DISENGAGE = "[{ op := .applyEffect Opportunity.disengaged .source }]"


def bodies(actions, record, out):
    """(name, body) of those that can be said. Hiding is something that nobody has to do."""
    found = []
    for a in actions:
        if a == "dash":
            record.cut("Dash with another Speed than walking")
            found.append(("dash", DASH))
        elif a == "disengage":
            out.imports.add("Dnd.Features.Opportunity")
            out.borrow("Opportunity.disengaged")
            found.append(("disengage", DISENGAGE))
        elif a == "hide":
            record.cut("Hide, which is not in the model")
        else:
            raise Missing(f"standard action:{a}")
    return found
