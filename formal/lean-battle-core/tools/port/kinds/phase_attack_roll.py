"""A spell attack roll with what follows a hit."""
from core import Missing, maps
from lean import lst
from rule import Place


@maps("phase", "attack_roll")
def attack_roll(node, rule):
    record = node.record
    # Melee or ranged is about distance and nearby enemies: the caller says `far` and `enemy-near`.
    melee = node.want("attackKind", "ranged_spell_attack", "melee_spell_attack") == "melee_spell_attack"
    targeting = record.map("attachment", node["attachment"], rule) if "attachment" in node else ".creatures 1"
    if targeting and targeting != ".creatures 1" and "repeats := true" not in targeting:
        record.fail(Missing("phase:attack_roll(several)", "several attack rolls in one action, also at one target"))
    graze = False
    for miss in node["onMiss"]:
        if miss.kind == "half_initial_damage_only":
            graze = True
        elif miss.kind != "none":
            record.fail(Missing(f"onMiss:{miss.kind}"))
            record.close(miss)
    place = Place(rule, "hit")
    for effect in node["onHit"]:
        record.map("effect", effect, place)
    rule.ability = True
    before, damage, after = place.close()
    missed = []
    if graze:
        # The damage of the hit itself, without what comes later.
        missed = ["{ op := .damage " + lst(place.packets) + " (half := true), guard := .miss }"]
    return targeting, [], ["{ op := .attackRoll (.spell a" + (" true" if melee else "") + ") }"] + before + ([damage] if damage else []) + missed + after \
        + ["{ op := .aftermath, guard := .hit }"]
