"""A Shield: +2 to the Armor Class of whoever is trained with it."""
from core import Missing, maps


@maps("record", "shield")
def shield(node, out):
    p = node["armorClassProjection"]
    if p.kind != "trained_shield_bonus":
        raise Missing(f"formula:{p.kind}")
    p.want("handUse", "shield"), p.want("trainingRequired", "shield")
    node.record.cut("changing what it wears or holds during a battle")
    out.passives.append(f"{{ feature := ⟨{node.record.base}⟩, contribution := {{ acBonus := {p['bonus']} }} }}")
    out.grants.append((f"srd-{node.record.word}", f"fun c => {{ c.learn ⟨{node.record.base}⟩ with shielded := true }}"))
