"""Every spell has a Verbal, Somatic or Material component, so the filter lets all of them through."""
from core import Missing, maps


@maps("trigger", "creature_casts_spell")
def creature_casts_spell(node, rule):
    if sorted(node["components"]) != ["M", "S", "V"]:
        raise Missing("trigger:creature_casts_spell(components)")
    return {"trigger": ".casts", "role": ".other", "aim": ".source"}
