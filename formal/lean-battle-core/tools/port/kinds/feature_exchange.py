"""Uses of one resource turned into uses of another. What a spell slot gives, and what it takes to make one."""
from core import Missing, maps
from kinds.uses_use_count import number
from lean import lst, where

SLOTS = range(1, 10)


def pool(record, unit):
    """(term of the resource, number of uses as a term in `c`)"""
    cap = record.library[unit]["mechanics"]
    cap = cap.get("resource") or cap["activationCost"]["resource"]
    return f"⟨{record.ids[unit][0]}⟩", number(Plain(cap["cap"]))


class Plain(dict):
    """A piece of another record, read as if it was a node."""
    @property
    def kind(self):
        return self["kind"]

    def want(self, key, *values):
        if self[key] not in values:
            raise Missing(f"cap:{key}={self[key]}")


def trade(out, name, offset, cost, requires, body, word):
    base = out.record.base
    out.defs.append(where(f"{name} : ActionSpec", {
        "id": f"⟨{base + offset}⟩", "magic": ".mundane", "requires": lst([f".hasFeature ⟨{base}⟩"] + requires), "cost": cost,
        "targeting": ".self", "body": lst([f"{{ op := {b} }}" for b in body])}))
    out.actions.append(name)
    out.verbs.append((f"srd-{out.record.word}/{word}", "action", base + offset))


def free(record, node):
    node.want("actionCost", "none")
    return "{ budget := { extras := 1 } }"


def font_of_inspiration(node, out):
    record = out.record
    record.close(node["recovery"])
    record.ignored["resource_recovery.recovery"] = "rests are outside of a battle"
    for e in node["exchanges"]:
        gain = e["gain"]
        if e["spend"].kind != "spell_slot" or gain.kind != "one_expended_class_feature_use":
            raise Missing("feature:resource_recovery(exchanges)")
        cap = record.library[gain["resourceUnitId"]]["mechanics"]["resource"]["cap"]
        if (cap["kind"], cap.get("minimum")) != ("ability_modifier", 1):
            raise Missing("exchange:cap")
        term, uses = pool(record, gain["resourceUnitId"])
        cost, most = free(record, e), f"(.ability .{cap['ability']})"
        for l in SLOTS:
            trade(out, f"slot{l}", l, cost, [f".hasUses (.spellSlot {l}) 1", f".expended {term} {most}"],
                  [f".exchange (.spellSlot {l}) 1 {term} 1 (some {most})"], f"slot-{l}")
        out.grants.append((f"srd-{record.word}", f"fun c => sharing ⟨{record.base}⟩ {term} ({uses}) c"))


@maps("feature", "resource_pool")
def font_of_magic(node, out):
    record, base = out.record, out.record.base
    term = f"⟨{base}⟩"
    if node["resource"].kind != "point_pool":
        raise Missing("exchange:pool")
    cap = node["resource"]["cap"]
    node["resource"]["poolId"], node["resetCadence"]["kind"]
    uses = number(cap)
    if (cap.kind, uses) != ("linear_per_level", "1 * c.level"):
        raise Missing("exchange:cap")
    for e in node["exchanges"]:
        gain, spend = e["gain"], e["spend"]
        if spend.kind == "spell_slot" and gain.kind == "class_feature_points":
            if gain["points"].kind != "equal_to_spent_spell_slot_level" or gain["resourceUnitId"] != record.id:
                raise Missing("exchange:points")
            cost = free(record, e)
            for l in SLOTS:
                trade(out, f"slot{l}", l, cost, [f".hasUses (.spellSlot {l}) 1", f".expended {term} .level"],
                      [f".exchange (.spellSlot {l}) 1 {term} {l} (some .level)"], f"slot-{l}")
        elif spend.kind == "class_feature_points" and gain.kind == "created_spell_slot_by_point_cost":
            e.want("actionCost", "bonus_action"), spend["resourceUnitId"], gain["createdSlotExpiry"]["kind"]
            for c in gain["costs"]:
                l = c["spellSlotLevel"]
                trade(out, f"create{l}", 10 + l, "{ budget := { bonusActions := 1 } }",
                      [f".levelAtLeast {c['minimumClassLevel']}", f".hasUses {term} {c['pointCost']}"],
                      [f".exchange {term} {c['pointCost']} (.spellSlot {l}) 1 none"], f"create-{l}")
        else:
            raise Missing("feature:resource_pool")
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn {term} (some ({term}, c.level))"))


@maps("feature", "resource_exchanges")
def wild_resurgence(node, out):
    record, base = out.record, out.record.base
    for e in node["exchanges"]:
        gain, spend, limit = e["gain"], e["spend"], e["limit"].kind
        cost = free(record, e)
        if (spend.kind, gain.kind, limit) == ("spell_slot", "one_expended_class_feature_use", "once_per_own_turn"):
            gain.want("condition", "no_unexpended_uses")
            term, uses = pool(record, gain["resourceUnitId"])
            for l in SLOTS:
                trade(out, f"slot{l}", l, f"{{ budget := {{ extras := 1 }}, marks := [{{ id := {base} }}] }}",
                      [f".hasUses (.spellSlot {l}) 1", f".expended {term} (.flat 1)"],
                      [f".exchange (.spellSlot {l}) 1 {term} 1 (some (.flat 1))"], f"slot-{l}")
        elif (spend.kind, gain.kind, limit) == ("one_class_feature_use", "created_spell_slot", "once_until_rest_finished"):
            e["limit"]["rest"], gain["createdSlotExpiry"]["kind"]
            term, uses = pool(record, spend["resourceUnitId"])
            l = gain["spellLevel"]
            trade(out, f"create{l}", 10 + l, f"{{ budget := {{ extras := 1 }}, resource := some (⟨{base}⟩, 1) }}", [f".hasUses {term} 1"],
                  [f".exchange {term} 1 (.spellSlot {l}) 1 none"], f"create-{l}")
        else:
            raise Missing("feature:resource_exchanges")
    out.grants.append((f"srd-{record.word}", f"fun c => (sharing ⟨{base}⟩ {term} {uses} c).learn ⟨{base}⟩ (some (⟨{base}⟩, 1))"))


@maps("feature", "spell_slot_healing_modifier")
def disciple(node, out):
    record, bonus = out.record, node["bonus"]
    node.want("appliesTo", "each_creature_healed_by_spell")
    t = node["trigger"]
    t.want("timing", "turn_spell_is_cast")
    if bonus.kind != "flat_plus_spell_slot_level" or t.kind != "caster_spell_slot_restores_hit_points":
        raise Missing("feature:spell_slot_healing_modifier")
    out.passives.append(f"{{ feature := ⟨{record.base}⟩, mends := some {bonus['flat']} }}")
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{record.base}⟩"))


@maps("feature", "initiative_focus_recovery")
def uncanny_metabolism(node, out):
    node["healing"], node["recovery"]
    out.record.close(node["healing"]), out.record.close(node["recovery"])
    if node.raw["recovery"]["when"]["kind"] != "roll_initiative":
        raise Missing("feature:initiative_focus_recovery")
    out.record.outside = "it happens while Initiative is rolled, and the sheets are those after that"


@maps("feature", "spell_slot_healing_caster_recovery")
def blessed_healer(node, out):
    """Once for each casting, however many creatures it heals: there is one spell with a slot in a turn. It cannot be left out."""
    record, base, amount = out.record, out.record.base, node["amount"]
    if amount.kind != "flat_plus_spell_slot_level":
        raise Missing("healing:amount")
    out.defs.append(where("blessed (l : Nat) : ReactionSpec", {
        "id": f"⟨{base} + l⟩", "magic": ".mundane", "trigger": ".healed", "role": ".source", "requires": f"[.hasFeature ⟨{base}⟩]",
        "occasions": "[[.slot l, .another]]", "aim": ".self", "compulsory": "true",
        "cost": f"{{ budget := {{ extras := 1 }}, marks := [{{ id := {base} }}] }}",
        "body": f"[{{ op := .heal (.dice (.flat 0) 1) (.flat ({amount['flat']} + l)) }}]"}))
    out.reactions.append("((slots 1 9).map blessed)")
    for l in SLOTS:
        out.verbs.append((f"srd-{record.word}/{l}", "reaction", base + l))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("feature", "circle_spell_recovery")
def natural_recovery(node, out):
    """One of the spells of the land once without a slot. The sheet says which land: a word for each."""
    from kinds.effect_grant_spell_access import cast
    record, base = out.record, out.record.base
    free = node["preparedSpellFreeCast"]
    record.close(node["recovery"])
    record.ignored["circle_spell_recovery.recovery"] = "rests are outside of a battle"
    if free["minimumSpellLevel"] != 1 or free["resource"].kind != "use_count" or free["resource"]["cap"]["uses"] != 1:
        raise Missing("circle_spell_recovery:free cast")
    free["resetCadence"].kind, free["resource"]["cap"].kind
    [grant] = record.library[free["sourceUnitId"]]["mechanics"]["grants"]
    learned = {}
    for land, tiers in grant["spellsByLand"].items():
        for t in tiers:
            for spell in t["spellIds"]:
                if record.library[spell]["mechanics"]["level"] < 1:
                    continue
                before = len(record.casts)
                cast(record, spell, None, None, pool="1")
                if len(record.casts) > before:
                    r = record.casts[-1]
                    # One use for all of them, and a feature for each spell.
                    r.charges, r.general, r.feature_base = (f"⟨{base}⟩", 1, 0), 0, base + 10 + 3 * before
                    learned.setdefault(land, []).append((t["minimumClassLevel"], r))
    rules, record.casts, record.untranslated = record.casts, [], False
    if record.missing:
        return
    for land, spells in learned.items():
        steps = f"let c := c.learn ⟨{base}⟩ (some (⟨{base}⟩, 1)); "
        for level, r in spells:
            # A Druid casts with Wisdom.
            steps += f"let c := if {level} ≤ c.level then c.learn ⟨{r.feature_base + (1 if r.ability else r.general)}⟩ else c; "
        out.grants.append((f"srd-{record.word}/{land}", f"fun c => {steps}c"))
    for r in rules:
        out.add(r)


@maps("feature", "metamagic_options")
def metamagic(node, out):
    """Seeking Spell: "If you make an attack roll for a spell and miss, you can spend 1 Sorcery Point to reroll the d20". The other
    options change a spell while it is being cast. Each of them is a choice, so they are left out one by one."""
    from kinds.answers import answer
    record, base, pool = out.record, out.record.base, out.record.ids[node["spends"]["resourceUnitId"]][0]
    [node[k] for k in ("choiceKey", "timing")], node["spellUseLimit"].kind, node["selectionRepeatability"].kind, node["spends"].kind
    for k in ("changeOn", "choiceCount"):
        record.close(node[k])
        record.ignored[f"metamagic.{k}"] = "the sheet says which options it has"
    for o in node["options"]:
        price, what = o["sorceryPointCost"], o["effectKind"]
        o["displayName"], o["id"], o["stackingMode"]
        if what == "missed_spell_attack_reroll":
            answer(out, 0, "seeking", ".attackMissed", ".source", ["{ op := .reroll }"], f"{{ resource := some (⟨{pool}⟩, {price}) }}",
                   [f".hasFeature ⟨{base}⟩"], "[[.spellAttack]]")
            out.grants.append((f"srd-{record.word}/seeking-spell", f"fun c => sharing ⟨{base}⟩ ⟨{pool}⟩ c.level c"))
        elif what == "damage_dice_reroll":
            record.ignored["metamagic.empowered"] = "the caller gives the sum of the dice, and either of two rolls has the same bounds"
        else:
            record.cut(f"{o['displayName']}")
