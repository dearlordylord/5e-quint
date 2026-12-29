"""8 + Proficiency Bonus + the modifier of the spellcasting ability."""
from core import maps


@maps("dc", "caster_spell_save_dc")
def caster_spell_save_dc(node, rule):
    if rule.dc is not None:
        return f"(.flat {rule.dc})"
    rule.ability = True
    return "(.spell a)"
