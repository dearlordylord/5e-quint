"""A monster that attaches itself to its target. SRD Stirge, Cloaker, Darkmantle."""
from core import maps
from kinds.attack_advantage_when import edge
from kinds.damage_type import damage_type
from kinds.holding import choke, comes_off, share
from kinds.traits_text import forced
from lean import lst, where
from prose.shapes import PLACES, ignore

GRIPS = {"cannot_repeat_this_attack": ", own := false", "repeats_this_attack_only_against_target": "", "attacks_only_target_with_advantage": ""}


@maps("onHit", "attach_to_target")
def attach_to_target(node, riders, after, monster):
    from kinds.procedure_attack_roll import printed_dice, rider
    record, out, held = node.record, monster.out, node["whileAttached"]

    def effect(name, k, **fields):
        out.defs.append(where(f"{name} : EffectKind", {"id": f"⟨{monster.ident(k)}⟩", "expiry": ".never", "clinging": "true", "perSource": "true", **fields}))
        out.effects.append(name)
        out.effect_names[str(monster.ident(k))] = []
    effect("attached", 37, conditions=f"[.{held['targetCondition']}]" if "targetCondition" in held else None)
    after.append((["{ op := .applyEffect attached .target }"], node.get("maxCreatureSize")))
    attacks = held.want("sourceAttacks", *GRIPS)
    monster.grips.append(f"{{ by_ := attached.id, most := some 1{GRIPS[attacks]} }}")
    if attacks == "attacks_only_target_with_advantage":
        # "The darkmantle can attack only the target": every other attack as well.
        edge(monster, ", .mine attached.id] }")
        number = monster.number
        monster.later.append(lambda: [monster.also(o, "grips", "{ by_ := attached.id, most := some 1 }") for o, k in monster.ordinals.items() if k != number])
    others = []
    if "sourceMovesOnlyWithTarget" in held:
        held.want("sourceMovesOnlyWithTarget", True)
    ignore(record, "attached", PLACES + ", and one that is attached moves with its target only")
    if "halvesDamageAndTargetTakesTheSame" in held:
        held.want("halvesDamageAndTargetTakesTheSame", True)
        share(monster, "attached")
    if "turnStartDamage" in held:
        hurt = held["turnStartDamage"]
        forced(monster, "Attached", {"trigger": ".turnStarts", "role": ".target", "aim": ".bearer attached.id",
                                     "body": ["{ op := .damage [" + rider(*printed_dice(hurt), damage_type(hurt["damageType"], None)) + "] }"]})
    if "coversTarget" in held:
        cover = held["coversTarget"]
        cover.want("suffocating", True), cover.want("when", "attack_roll_had_advantage")
        effect("covered", 38, conditions=f"[.{cover['condition']}]", during="some attached.id")
        fresh, level = choke(monster, "covered")
        fresh = [b.removesuffix(" }") + ", guard := .if_ [.notTarget (.bears covered.id)] }" for b in fresh]
        n = monster.number
        out.reactions.append(f"{{ Basic.onHit {monster.ident(36)} ⟨{monster.ident(0)}⟩ {n} {lst(fresh + ['{ op := .applyEffect covered .target }'])} "
                             f"(sizes := some .{cover['maxCreatureSize']}) with occasions := [[.attack {n}, .advantage]] }}")
        others = ["covered", level]
    comes_off(monster, node["detach"], "attached", others)
