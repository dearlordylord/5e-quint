"""SRD "Dispel Magic": "Any ongoing spell of level 3 or lower on the target ends. For each ongoing spell of level 4 or higher on the target, make an
ability check using your spellcasting ability (DC 10 plus that spell's level). On a successful check, the spell ends." """
from core import Missing, maps

# More spells of a higher level than its own do not lie on one creature. The later ones come first, so that a number stays that of its spell.
MOST = 12


@maps("effect", "end_ongoing_spells")
def end_ongoing_spells(node, place):
    node.want("maxSpellLevel", "caster_slot_level")
    place.op(".deed (.dispel none)")
    place.record.cut("dispelling a magical effect that lies on no creature, or an object")


@maps("phase", "ability_check_gate")
def ability_check_gate(node, rule):
    done = node["onPass"]
    if done.kind != "end_ongoing_spells" or node["dc"] != 10:
        raise Missing(f"phase:ability_check_gate({done.kind})")
    node.want("ability", "caster_spellcasting_ability"), node.want("autoSuccessIfCasterSlotGte", "target_spell_level")
    done.want("maxSpellLevel", "contested_spell_level")
    rule.ability = True
    targeting = node.record.map("attachment", node["attachment"], rule)
    return targeting, [], [i for k in reversed(range(MOST)) for i in (f"{{ op := .unravel a {k} }}", f"{{ op := .deed (.dispel (some {k})), guard := .saved }}")]
