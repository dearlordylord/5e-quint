""""If the target is Large or smaller and the elephant moved 20+ feet straight toward it immediately before the hit". The caller knows how
it moved (`charge.py`). The size is asked of the target."""
from core import maps
from kinds.charge import charged
from kinds.damage_type import damage_type


@maps("onHit", "straight_movement_rider")
def straight_movement_rider(node, riders, after, monster):
    from kinds.procedure_attack_roll import printed_dice, rider
    fact, number, own = charged(monster, node), monster.number, f"⟨{monster.ident(0)}⟩"
    node.want("condition", "prone")
    size = node["maxCreatureSize"]
    if "extraDamage" in node:
        extra = node["extraDamage"]
        riders.append(rider(*printed_dice(extra), damage_type(extra["damageType"], None), f".if_ [.targetUpTo .{size}, .told {fact}]"))
    monster.out.reactions.append(
        f"{{ Basic.onHit {monster.ident(monster.answers)} {own} {number} [{{ op := .applyEffect prone .target }}] "
        f"(sizes := some .{size}) with occasions := [[.attack {number}, .told {fact}]] }}")
    monster.answers += 1
    if "grantedAttackProcedureOrdinal" in node:
        ordinal = node["grantedAttackProcedureOrdinal"]
        ident = monster.ident(monster.answers)
        monster.answers += 1

        def pounce():
            """It "can make one Bite attack against it": a choice, with that attack and no other."""
            k = monster.ordinals[ordinal]
            monster.out.reactions.append(
                f"{{ id := ⟨{ident}⟩, magic := .mundane, trigger := .struck, role := .source, requires := [.hasFeature {own}], "
                f"targetRequires := [.sizeUpTo .{size}], occasions := [[.attack {number}, .told {fact}]], aim := .target, "
                f"cost := {{ budget := {{ extras := 1 }} }}, attack := some {k}, body := Basic.weaponHit }}")
            monster.out.verbs.append((f"srd-{monster.record.word}.{monster.word(monster.attacks[k][0])}-after-charge", "reaction", ident))
        monster.later.append(pounce)
