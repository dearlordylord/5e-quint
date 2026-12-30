from core import maps


@maps("trigger", "hit_by_attack_roll")
def hit_by_attack_roll(node, rule):
    return {"trigger": ".attackHit", "role": ".target", "aim": ".self"}
