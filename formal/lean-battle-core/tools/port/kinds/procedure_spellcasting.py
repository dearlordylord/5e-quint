"""Spells of a stat block, at will or so many times a day: the rules of the spells, with another price. The DC and
the attack bonus are on the sheet (`Creature.casting`). One without a translation is left out."""
from core import Missing, maps
from kinds.effect_grant_spell_access import printed_dc, translations
from lean import camel


@maps("procedure", "spellcasting")
def spellcasting(node, monster, entry, place):
    record, out = node.record, monster.out
    node["name"]
    monster.silent = False
    if "components" in node:
        monster.silent = node["components"]["v"] is False
        record.close(node["components"])
        record.ignored["procedure:spellcasting.components"] = "of the components only the words count"
    if place not in ("actions", "bonusActions"):
        raise Missing("procedure:spellcasting(as a Reaction)")
    ability = node["ability"]
    dc = printed_dc(node["spellSaveDc"]) if "spellSaveDc" in node else None
    bonus = record.number(node["spellAttackBonus"]) if "spellAttackBonus" in node else None
    # A second list, such as one for Bonus Actions, may leave numbers out. It must not contradict the first.
    for key, value in (("ability", f".{ability}"), ("saveDc", dc and f"some {dc}"), ("attackBonus", bonus and f"some {bonus}")):
        if value and monster.casting.setdefault(key, value) != value:
            raise Missing("procedure:spellcasting(two sets of numbers)")
    for group in node["groups"]:
        refs, limit = group["resourceRefs"], None
        if refs.kind == "some" and group.kind == "limited":
            limit = refs["ordinals"]
            if len(limit) != 1 or limit[0] not in monster.resources and limit[0] not in monster.recharges:
                raise Missing("procedure:spellcasting(resources)")
        elif refs.kind != "none" or group.kind != "at_will":
            raise Missing(f"procedure:spellcasting({group.kind})")
        mark = limit and monster.recharges.get(limit[0])
        for s in group["spells"]:
            before = len(out.actions)
            entry_(s, None if mark else limit and limit[0], monster, place, ability)
            if mark:
                # One die for all of them: "Recharge 5–6".
                out.actions[before:] = [f"{{ {a} with cost := {{ ({a}).cost with marks := ({a}).cost.marks ++ [{mark}] }} }}" for a in out.actions[before:]]


def entry_(s, limit, monster, place, ability):
    record, out = monster.record, monster.out
    spell, level = s["spellId"], s.get("castAtLevel", None)
    if "restriction" in s:
        record.close(s["restriction"])
        record.cut(f"casting {spell}, with changes of its own")
        return
    if spell not in record.library:
        record.cut(f"casting {spell}, which has no record")
        return
    rules = translations(record, spell)
    if not rules:
        return
    uses = None
    if limit is not None:
        uses, n = monster.resources[limit]
        if limit in monster.each:
            # "1/Day Each": a pool for each spell.
            uses = f"⟨{monster.ident(30 + len(monster.pools))}⟩"
            monster.pools.append((uses, n))
    module = camel(spell)
    out.imports.add(f"Dnd.Content.{module}")
    for rule in rules:
        casting(rule, spell, module, level, uses, monster, place, ability)


def casting(rule, spell, module, level, uses, monster, place, ability):
    """An action for each way to cast it that the stat block has."""
    record, out = monster.record, monster.out
    name = f"Dnd.Content.{module}.{rule.prefix('action')}"
    slot = level or rule.level
    takes = f"{{ {place} := 1 }}"
    for v, (a, w, x) in enumerate(rule.variants or [(None, None, None)]):
        if a not in (None, ability):
            continue
        args = "".join(f" {t}" for t in [str(v) if rule.variants else None, f".{a}" if a else None, x, str(slot) if rule.slots else None] if t)
        ident = monster.ident(100 + len(out.innate))
        out.innate.append(ident)
        use = f"some {uses}" if uses else "none"
        out.actions.append(f"({name}{args}).innate {ident} ⟨{monster.ident(0)}⟩ ({use}) (some {takes}){' true' if monster.silent else ''}".replace(f"({name})", name))
        for k in range(len(rule.effects)):
            out.borrow(f"Dnd.Content.{module}.{rule.effect_text(k, v, a, x, slot)}")
        for _, name in rule.fixed:
            out.borrow(f"Dnd.Content.{module}.{name}")
        out.verbs.append((f"srd-{record.word}.{spell.replace('_', '-')}" + (f"/{rule.mode}" if rule.mode else "") + (f"/{w}" if w else ""), "action", ident))
