"""Magic Resistance."""
from core import maps


@maps("trait", "saving_throw_advantage_against_spell_or_other_magical_effect")
def magic_resistance(node, monster):
    monster.add("magicModes", ".all { adv := 1 }")
