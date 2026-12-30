"""Advantage of one attack under a condition, as data."""
from core import Missing

SAYS = {"target_is_grappled_by_source": ", .held .grappled] }", "target_is_missing_hit_points": ", .target .hurt] }", "first_round_of_combat": "], firstRound := true }"}


def advantage_when(node, monster):
    when = node["advantageWhen"]
    if when not in SAYS:
        raise Missing(f"value:attack_roll.advantageWhen={when}")
    edge(monster, SAYS[when])


def edge(monster, rest):
    """Advantage with the attack that is being read, and what else it takes."""
    monster.out.passives.append(f"{{ feature := ⟨{monster.ident(0)}⟩, edges := [{{ whenever := [.made (.attack {monster.number}){rest}] }}")
