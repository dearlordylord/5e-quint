"""Knowing a spell, or an item that casts it.

Knowing: the spell is a record of its own, and the sheet says who has it. Casting it from an item: the
translation of the spell again, with the price and the DC of the item. A spell without a translation is cut,
because nobody has to cast it."""
from core import Missing, Record, load, maps

GAPS = load("gaps.json")


@maps("effect", "grant_spell_access")
def grant_spell_access(node, place):
    record = node.record
    mode = node["mode"]
    word = mode if isinstance(mode, str) else mode.kind
    if word in ("prepared", "known") and set(node.raw) <= {"kind", "mode", "spellId"}:
        record.ignored["effect:grant_spell_access(prepared)"] = "what it grants is a record of its own"
        record.close(node)
        return
    if "durationOverride" in node and record.library[node["durationOverride"]["endsWhenGrantedSpellEnds"]]["mechanics"]["castingTime"]["kind"] in ("minutes", "hours"):
        record.cut(f"casting {node['spellId']} while a spell lasts that takes minutes to cast")
        record.close(node)
        return
    if word not in ("at_will", "charge_cast") or not set(node.raw) <= {"kind", "mode", "spellId", "dcOverride", "targetRestriction"}:
        raise Missing(f"effect:grant_spell_access({word})", "casting it with a change that has no mapper")
    dc = printed_dc(node["dcOverride"]) if "dcOverride" in node else None
    restriction = node.get("targetRestriction", None)
    restriction = getattr(restriction, "kind", restriction)
    if restriction not in (None, "self_only"):
        raise Missing("effect:grant_spell_access(targetRestriction)")
    rule = cast(record, node["spellId"], dc, None if word == "at_will" else mode)
    if rule and restriction:
        rule.targeting = ".self"


def printed_dc(node):
    if node.kind != "fixed":
        raise Missing(f"dc:{node.kind}")
    return node["dc"]


class Captured:
    """Stands in for the module while the spell is read."""

    def __init__(self, record, spell, dc):
        self.casting_name = "".join(p if i == 0 else p.capitalize() for i, p in enumerate(spell.split("_")))
        self.word = f"{record.word}.{spell.replace('_', '-')}"
        self.dc, self.rules = dc, []
        self.every_choice = False      # does whoever refers to it take a rule for each choice of the caster?

    def add(self, rule):
        self.rules.append(rule)


def translated(record, spell):
    """The first of its `translations`, or `None`."""
    return next(iter(translations(record, spell)), None)


def translations(record, spell):
    """The rules of the spell itself, for whoever refers to its module: one, or one for each thing that the caster chooses, as the
    word of Command. `[]`: there is none, and it is cut."""
    raw = record.library[spell]
    sub = Record(raw, record.ids, record.ignore_list, record.library)
    got = Captured(record, spell, None)
    got.casting_name, got.word, got.every_choice = "action", None, True
    sub.map("record", sub.node, got)
    if sub.outside:
        record.ignored[f"casting {spell}"] = sub.outside
        return []
    sub.audit()
    gap = GAPS.get(spell, {})
    if sub.missing or gap.get("blocks") or not got.rules:
        record.cut(f"casting {spell}, which has no translation")
        return []
    rule = got.rules[0]
    if rule.reaction:
        record.cut(f"casting {spell} as a Reaction")
        return []
    if rule.spare:
        record.cut(f"casting {spell}, which needs a pool besides its price")
        return []
    for c in sub.cuts + gap.get("cuts", []):
        if "a slot of level" not in c:
            record.cut(f"{spell}: {c}")
    return got.rules


def cast(record, spell, dc, mode, pool=None):
    """The rule for casting it, or `None` if there is none. `pool`: how often, if it has uses of its own."""
    raw = record.library.get(spell)
    if raw is None:
        raise Missing(f"effect:grant_spell_access(no record {spell})")
    sub = Record(raw, record.ids, record.ignore_list, record.library)
    got = Captured(record, spell, dc)
    sub.map("record", sub.node, got)
    if not sub.outside:
        sub.audit()
    gap = GAPS.get(spell, {})
    if sub.outside:
        record.ignored[f"casting {spell}"] = sub.outside
        [mode[k] for k in ("baseCharges", "minLevel", "maxLevel", "perLevelCharges")] if mode else None
        return None
    if sub.missing or gap.get("blocks") or not got.rules or got.rules[0].reaction:
        record.cut(f"casting {spell}, which has no translation" if not (got.rules and got.rules[0].reaction)
                   else f"casting {spell} as a Reaction")
        [mode[k] for k in ("baseCharges", "minLevel", "maxLevel", "perLevelCharges")] if mode else None
        record.untranslated = True
        return None
    rule = got.rules[0]
    # The item's own words say which action it takes, the record of the spell says so too: both have to agree.
    if rule.cost not in ({"actions": 1}, {"bonusActions": 1}):
        raise Missing("effect:grant_spell_access(other casting time)")
    for c in sub.cuts + gap.get("cuts", []):
        record.cut(f"{spell}: {c}")
    if mode:
        low, high = mode["minLevel"], mode["maxLevel"]
        if low < rule.level:
            raise Missing("value:charge_cast.minLevel")
        rule.slots = list(range(low, high + 1))
        rule.charges = ("?", mode["baseCharges"], mode["perLevelCharges"])
    else:
        # As often as somebody likes, at its lowest level.
        rule.slots = [rule.level] if rule.level else None
        rule.charges = None
        rule.free = True
    rule.home = rule.record.base + rule.block
    if not pool:
        rule.verbal = False       # SRD "Spells Cast from Items": "without any components"
    rule.record, rule.block = record, 100 * (record.casts[-1].blocks if record.casts else 0)
    rule.feature, rule.feature_base, rule.general = False, record.base, 3
    rule.effect_name = spell.replace("_", "-")
    if pool:
        rule.charges, rule.pool = (f"⟨{record.base + 4 + len(record.casts)}⟩", 1, 0), pool
    record.casts.append(rule)
    return rule
