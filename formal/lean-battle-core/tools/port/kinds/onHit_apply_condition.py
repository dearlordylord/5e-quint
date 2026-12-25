"""A condition on a hit, with or without a limit of size."""
from core import Missing, maps
from lean import lst, where

EXPIRY = {
    # The end of a turn that goes on when the effect comes does not count, see `Expiry`.
    "source_next_turn_end": ".endOfSource 1",
    "source_next_turn_start": ".startOfSource 1",
    "target_next_turn_end": ".endOfBearer 1",
    "target_next_turn_start": ".startOfBearer 1",
}


def unhealing(node, condition):
    """"Until this poison ends, the target can't regain Hit Points": whoever is immune to the condition can."""
    return {"bars": "[.healing]", "barsWith": f"some .{condition}"} if node.get("preventsHitPointRegain") else {}


def impose(node, after, monster, size=None):
    condition = node["condition"]
    if condition == "prone":
        if "expiresAt" in node:
            raise Missing("onHit:prone that expires")
        after.append((["{ op := .applyEffect prone .target }"], size))
        return
    if condition not in ("blinded", "charmed", "deafened", "frightened", "incapacitated", "paralyzed", "poisoned",
                         "restrained", "stunned", "unconscious"):
        raise Missing(f"onHit:{condition}")
    if "expiresAt" not in node:
        raise Missing(f"onHit:{condition}(no end)")
    ends = node["expiresAt"].kind
    if ends not in EXPIRY:
        raise Missing(f"duration:{ends}")
    k = monster.specials
    monster.specials += 1
    ident = monster.ident(k)
    monster.out.defs.append(where(f"effect{k} : EffectKind", {
        "id": f"⟨{ident}⟩", "expiry": EXPIRY[ends], "conditions": lst([f".{condition}"]), **unhealing(node, condition)}))
    monster.out.effects.append(f"effect{k}")
    monster.out.effect_names[str(ident)] = []
    after.append(([f"{{ op := .applyEffect effect{k} .target }}"], size))


@maps("onHit", "apply_condition")
def apply_condition(node, riders, after, monster):
    impose(node, after, monster)


@maps("onHit", "apply_condition_if_target_size_at_most")
def apply_condition_if_target_size_at_most(node, riders, after, monster):
    impose(node, after, monster, node['maxCreatureSize'])
