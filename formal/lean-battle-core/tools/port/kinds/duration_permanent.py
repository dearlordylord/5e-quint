"""Until dispelled: longer than any battle."""
from core import Missing, maps
from rule import Duration


@maps("duration", "permanent")
def permanent(node, rule):
    others = [e if isinstance(e, str) else e.kind for e in node.get("endsOn", []) if (e if isinstance(e, str) else e.kind) != "dispel"]
    known = {"damage": ".damaged"}
    for e in others:
        if e not in known:
            raise Missing(f"early:{e}")
    return Duration(".never", ends_on=[known[e] for e in others])
