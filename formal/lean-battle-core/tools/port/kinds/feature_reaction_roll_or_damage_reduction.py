"""A Reaction that takes something off an attack roll or the damage of an attack."""
from core import Missing, maps
from kinds.answers import CHECKS, answer, by_level, dice
from lean import lst

REACTION = "{ budget := { reactions := 1 } }"
PHYSICAL = "[.bludgeoning, .piercing, .slashing]"


@maps("feature", "reaction_roll_or_damage_reduction")
def reaction_roll_or_damage_reduction(node, out):
    record, base = node.record, node.record.base
    own = [f".hasFeature ⟨{base}⟩"]
    price, uses = REACTION, "none"
    if "resourceUnitId" in node:
        price = f"{{ budget := {{ reactions := 1 }}, resource := some (⟨{record.ids[node['resourceUnitId']][0]}⟩, 1) }}"
    for m in node["modifiers"]:
        kind, trigger = m.kind, m["trigger"]
        for sight in ("requiresVisibleAttacker", "requiresVisibleCreature", "rangeFeet"):
            if sight in trigger:
                trigger[sight]
                record.ignored["trigger.requiresVisible, rangeFeet"] = "sight and range are caller facts (`no-<reaction>`)"
        if kind == "fall_damage_reduction":
            record.outside = "nobody falls in the model"
            return
        reduction = m["reduction"]
        if (kind, trigger.kind, reduction.kind) == ("attack_damage_reduction", "hit_by_attack_roll", "half_damage"):
            if reduction["rounding"] != "down":
                raise Missing("reduction:rounding")
            answer(out, 0, "reaction", ".attackHit", ".target", [], price, own, alters="[.halveBlow]")
        elif (kind, trigger.kind, reduction.kind) == ("attack_damage_reduction", "hit_by_attack_roll", "dice_plus_ability_modifier_plus_class_level"):
            deflect(m, trigger, reduction, out, price)
            return
        elif (kind, trigger.kind, reduction.kind) == ("attack_roll_reduction", "creature_succeeds_attack_roll", "bardic_inspiration_die"):
            source = record.library["bard_bardic_inspiration"]["mechanics"]["phases"][0]["effects"][0]["die"]
            die = by_level(type(node)(source, "", record))
            answer(out, 0, "reaction", ".attackHit", ".other", [f"{{ op := .adjust .lower {die} }}"], price, own)
        elif kind == "ability_check_reduction":
            record.cut(CHECKS)
            record.close(m)
        elif kind == "damage_roll_reduction":
            record.cut("a die off a damage roll")
            record.close(m)
        else:
            raise Missing(f"modifier:{kind}({reduction.kind})")
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩ {uses}"))


def deflect(m, trigger, reduction, out, price):
    """Deflect Attacks. From level 13 on against damage of any type."""
    record, base = out.record, out.record.base
    if sorted(trigger["damageIncludes"]) != ["bludgeoning", "piercing", "slashing"]:
        raise Missing("trigger:damageIncludes")
    body = [f"{{ op := .adjust .lessen {dice(reduction['dice'])} [.ability .{reduction['ability']}, .level] }}"]
    answer(out, 0, "reaction", ".attackHit", ".target", body, price, [f".hasFeature ⟨{base}⟩"], f"[[.deals {PHYSICAL}]]")
    answer(out, 1, "anyType", ".attackHit", ".target", body, price, [f".hasFeature ⟨{base + 1}⟩"])
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn (if {trigger['anyDamageTypeAtClassLevel']} ≤ c.level then ⟨{base + 1}⟩ else ⟨{base}⟩)"))
    record.cut("a spell attack that does Bludgeoning, Piercing or Slashing damage, before level 13")
    if "zeroDamageRedirect" in m:
        record.cut("sending the attack on for a Focus Point")
        record.close(m["zeroDamageRedirect"])
