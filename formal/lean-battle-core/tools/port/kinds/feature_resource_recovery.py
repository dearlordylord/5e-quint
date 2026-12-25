"""Getting uses or slots back with a rest. Paying for them in a battle is another matter."""
from core import Missing, maps
from kinds.feature_exchange import font_of_inspiration


@maps("feature", "resource_recovery")
def resource_recovery(node, out):
    if "exchanges" in node:
        return font_of_inspiration(node, out)
    when = node["recovery"]["when"]
    if when.kind == "finish_rest" or when.kind == "activation" and when["activationCost"].kind == "one_minute_rite":
        node.record.close(node["recovery"])
        node.record.ignored["feature:resource_recovery"] = "it needs a rest or a minute"
        return
    raise Missing(f"feature:resource_recovery({when.kind})")
