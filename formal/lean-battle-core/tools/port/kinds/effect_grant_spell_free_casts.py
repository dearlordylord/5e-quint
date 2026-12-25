"""Casting a spell without a slot, so many times before a rest: the translation of the spell again, with a pool
of its own."""
from core import Missing, maps
from kinds.effect_grant_spell_access import cast


@maps("effect", "grant_spell_free_casts")
def grant_spell_free_casts(node, place):
    count = node["count"]
    if not isinstance(count, int) and getattr(count, "kind", None) != "proficiency_bonus":
        raise Missing(f"effect:grant_spell_free_casts({count if isinstance(count, str) else count.kind})")
    number = str(count) if isinstance(count, int) else "profBonus c.level"
    if "scaling" in node:
        node["scaling"].want("axis", "class")
        for t in node["scaling"]["tiers"]:
            number = f"(if {t['atLevel']} ≤ c.level then {t['count']} else {number})"
    if cast(node.record, node["spellId"], None, None, pool=number) is None:
        node.record.close(node)  # it cannot be cast in a battle of the model, so nothing about it matters
