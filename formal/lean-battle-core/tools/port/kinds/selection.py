"""How many creatures, and which."""
from core import Missing


def count(node, rule):
    """`linear`: more of them for a higher slot."""
    if isinstance(node, int):
        return str(node)
    if node.kind == "linear" and rule.slots:
        base, level, per = node["base"], node["baseLevel"], node["perSlotAboveBase"]
        if level != rule.level:
            raise Missing("value:linear.baseLevel")
        rule.scaled = True
        if rule.reaction:
            return str(base)
        return f"({base} + {'' if per == 1 else f'{per} * '}(slot - {level}))"
    if node.kind == "threshold_tiers":
        node.want("axis", "character")
        steps = [(t["atLevel"], t["value"]) for t in node["tiers"]]
        rule.limits["tiers"] = "[" + ", ".join(f"({a}, {n})" for a, n in [(0, node["base"]), *steps]) + "]"
        return str(max(n for _, n in steps))
    raise Missing(f"count:{node.kind}")


def creatures(node, rule):
    record = node.record
    mode = node.want("mode", "one", "choose_up_to", "any_number")
    kinds = node.get("targetKinds", ["creature"])
    if "creature" not in kinds and set(kinds) <= {"object", "location"}:
        record.close(node)
        return None
    if "creature" not in kinds:
        raise Missing("target:" + "+".join(kinds))
    if "object" in kinds or "location" in kinds:
        record.cut("objects as targets")
    if "typeFilter" in node:
        rule.target_requires.append(".ofType [" + ", ".join("." + t for t in node["typeFilter"]) + "]")
    if "creatureSizeFilter" in node:
        size = node["creatureSizeFilter"]
        if size.kind != "exact" or size["creatureSize"] != "tiny":
            raise Missing(f"target:size {size.kind}")
        rule.target_requires.append(".sizeUpTo .tiny")
    repeats = node.get("repeatsAllowed", False)
    if "stateFilter" in node:
        state = {"bloodied": ".bloodied", "zero_hp_not_dead": ".dying"}
        for s in node["stateFilter"]:
            if s not in state:
                raise Missing(f"target:{s}")
            rule.target_requires.append(state[s])
    if mode == "one":
        return ".creatures 1"
    if mode == "any_number":
        return ".creatures everybody"
    return f".creatures {count(node['count'], rule)}" + (" (repeats := true)" if repeats else "")
