"""Several triggers: the first one, and those that name a spell. The others are cut, because reacting is a choice."""
from core import maps


@maps("trigger", "any_of")
def any_of(node, rule):
    first, *others = node["triggers"]
    for t in others:
        if t.kind == "targeted_by_named_spell":
            rule.also.append(node.record.map("trigger", t, rule))
            continue
        node.record.cut(f"the trigger {t.kind}")
        node.record.close(t)
    return node.record.map("trigger", first, rule)


def named(record, spell):
    """What the casting of this spell announces to its targets, if something answers it."""
    return record.ids[spell][0] + 95


@maps("trigger", "targeted_by_named_spell")
def targeted_by_named_spell(node, rule):
    return {"trigger": f"(.announced {named(node.record, node['spellId'])})", "role": ".target"}
