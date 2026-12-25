"""Empowered Strikes: "you can deal your choice of Force damage or its normal damage type". The choice is made when the strike hits."""
from core import Missing, maps
from kinds.answers import answer


@maps("effect", "grant_unarmed_strike_damage_type_choice")
def damage_type_choice(node, place):
    if not getattr(place, "passive", False):
        raise Missing("effect:grant_unarmed_strike_damage_type_choice(for a while)")
    record, out = node.record, place.out
    types = [t for t in node["damageTypeChoice"] if t != "unarmed_strike_normal"]
    if len(types) != 1 or len(node["damageTypeChoice"]) != 2:
        raise Missing("effect:grant_unarmed_strike_damage_type_choice(several)")
    answer(out, 0, types[0], ".attackHit", ".source", [], None, [f".hasFeature ⟨{record.base}⟩"], "[[.withTag .unarmed]]", aim=".target",
           alters=f"[.retype .{types[0]}]")
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{record.base}⟩"))
