"""Pack Tactics. That the ally is there and is not Incapacitated is a caller fact, `ally-near`."""
from core import maps


@maps("trait", "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target")
def pack_tactics(node, monster):
    monster.add("attackWhen", "{ PerSituation.all {} with allyNear := { adv := 1 } }")
