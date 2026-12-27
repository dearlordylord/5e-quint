"""The Half-Dragon: damage of the type that it resists, which the GM has chosen. The word that puts it on a sheet chooses both."""
from core import Missing, maps
from kinds.procedure_attack_roll import printed_dice, rider


@maps("onHit", "damage_of_chosen_resistance_type")
def damage_of_chosen_resistance_type(node, riders, after, monster):
    options = monster.record.raw["statBlock"].get("resistances", {})
    if options.get("kind") != "choose_one_from" or monster.attacks:
        raise Missing("damageType:chosen_with_the_stat_block")
    dice, sides, flat = printed_dice(node)
    here = len(riders)
    riders.append(rider(dice, sides, flat, f".{options['options'][0]}"))
    # `riders` goes on to grow. The sheet asks for the changed attack when all of it is read.
    monster.of_choice = lambda t: "weapon := { attack0 with riders := [" + ", ".join(
        rider(dice, sides, flat, f".{t}") if i == here else r for i, r in enumerate(riders)) + "] }"
