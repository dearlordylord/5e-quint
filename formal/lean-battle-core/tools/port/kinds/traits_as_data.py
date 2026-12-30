"""Traits that production has as data and that were text before. What they mean is in `text_traits.py`, which still reads the ones that are text."""
from core import Missing, maps
from kinds import text_traits
from kinds.record_statBlock import TRAITS


def said(kind, fn, **words):
    """The trait `kind` does what `fn` does for a text with these words."""
    @maps("trait", kind)
    def mapper(node, monster):
        fn(monster, kind, words)


said("attack_roll_advantage_while_bloodied", text_traits.bloodied, saves=None)
said("attack_roll_and_saving_throw_advantage_while_bloodied", text_traits.bloodied, saves=True)
said("melee_attack_roll_advantage_while_bloodied", text_traits.bloodied_melee)
said("attack_roll_against_self_disadvantage_unless_incapacitated", text_traits.blurred)
said("attack_roll_advantage_against_creature_missing_hit_points", text_traits.blood)
said("attack_roll_disadvantage_in_bright_light", text_traits.dazzled, where="in Bright Light", what="attack rolls")
said("attack_roll_and_ability_check_disadvantage_in_sunlight", text_traits.dazzled, where="in sunlight", what="ability checks and attack rolls")
said("d20_test_disadvantage_in_sunlight", text_traits.dazzled, where="in sunlight", what="D20 Tests")


@maps("trait", "emanation_attack_roll_and_saving_throw_advantage")
def aura_of_authority(node, monster):
    node["radiusFeet"]
    node.record.ignored.setdefault("trait:emanation.radiusFeet", "the caller names the creatures in an area")
    text_traits.authority(monster, node.kind, {})


@maps("trait", "dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated")
def evasion(node, monster):
    monster.add("evades", TRAITS["Evasion"]["contribution"]["evades"])


@maps("trait", "saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss")
def greater_magic_resistance(node, monster):
    monster.add("magicProof", "1")


@maps("trait", "movement_does_not_provoke_opportunity_attacks", "flying_does_not_provoke_opportunity_attacks")
def flyby(node, monster):
    text_traits.flies_by(monster, node.kind, {"how": None if node.kind.startswith("movement") else "fly"})


@maps("trait", "one_reaction_on_every_turn")
def reactive(node, monster):
    monster.sheet["reactive"] = "true"


@maps("trait", "has_invisible_condition")
def invisible(node, monster):
    monster.sheet["innate"] = "[.invisible]"


@maps("trait", "multiple_heads")
def multiple_heads(node, monster):
    raise Missing("trait:Multiple Heads", "a counter that damage within one turn lowers and the end of a turn raises, death at 0")


@maps("trait", "opportunity_attack_reaction_per_head_beyond_first")
def reactive_heads(node, monster):
    raise Missing("trait:Reactive Heads", "Reactions for Opportunity Attacks only, as many as a counter says")
