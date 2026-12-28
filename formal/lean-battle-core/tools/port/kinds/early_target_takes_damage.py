from core import maps


@maps("early", "target_takes_damage")
def target_takes_damage(node):
    return [".damaged"]
