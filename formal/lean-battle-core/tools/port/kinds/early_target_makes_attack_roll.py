from core import maps


@maps("early", "target_makes_attack_roll")
def target_makes_attack_roll(node):
    return [".attacks"]
