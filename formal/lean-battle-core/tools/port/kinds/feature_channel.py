"""Uses of a pool of the class for something that is told at once: Turn Undead, Abjure Foes, Land's Aid, Preserve Life."""
from core import Missing, maps
from kinds.uses_use_count import number
from lean import lst, where

SPELLS_WITH = {"cleric": "wis", "druid": "wis", "paladin": "cha"}


def channel(node, out, name, fields, word=None):
    """The action, with one use of the pool in its price."""
    record, base = out.record, out.record.base
    cost = node["activationCost"]
    if cost.kind != "standard_action" or cost["action"] != "magic":
        raise Missing("casting:standard_action")
    pool, n = node["spends"]["resourceUnitId"], node["spends"]["amount"]
    term = f"⟨{record.ids[pool][0]}⟩"
    out.defs.append(where(f"{name} : ActionSpec", {
        "id": f"⟨{base}⟩", "magic": ".mundane", "magicAction": "true", "requires": f"[.hasFeature ⟨{base}⟩]",
        "cost": f"{{ budget := {{ actions := 1 }}, resource := some ({term}, {n}) }}", **fields}))
    out.actions.append(name)
    out.verbs.append((f"srd-{record.word}", "action", base))
    mechanics = record.library[pool]["mechanics"]
    cap = type(node)((mechanics.get("resource") or mechanics["activationCost"]["resource"])["cap"], "", record)
    out.grants.append((f"srd-{record.word}", f"fun c => sharing ⟨{base}⟩ {term} ({number(cap)}) c"))


def dc(node, record):
    if node["dc"].kind != "class_spellcasting_spell_save_dc":
        raise Missing(f"dc:{node['dc'].kind}")
    return f"(.spell .{SPELLS_WITH[record.raw['className']]})"


def rounds(d):
    if (d["amount"], d["unit"]) != (1, "minute"):
        raise Missing("duration:other than a minute")
    return ".startOfSource 10"


@maps("feature", "magic_action_save_gated_condition")
def save_gated_condition(node, out):
    record, base, fail = out.record, out.record.base, node["onFail"]
    if fail.kind != "apply_conditions":
        raise Missing(f"onFail:{fail.kind}")
    ends = set(fail["duration"]["endsOn"])
    tether = {"source_has_incapacitated_condition", "source_dies"}
    if ends - tether != {"target_takes_any_damage"} or ends & tether not in (set(), tether):
        raise Missing("duration:endsOn")
    more, requires, limits = {}, None, {}
    who = node["targetSelection"]
    who["rangeFeet"]
    if who.kind == "chosen_creatures_of_type_within_range":
        requires = "[.ofType [" + ", ".join("." + t for t in who["creatureTypes"]) + "]]"
    elif who.kind == "visible_creatures_within_range":
        count = who["count"]
        if count.kind != "ability_modifier" or count["minimum"] != 1:
            raise Missing("count:other")
        limits["most"] = f"some (.ability .{count['ability']})"
    else:
        raise Missing(f"target:{who.kind}")
    move = fail["turnBehavior"]
    if move.kind == "move_away_from_source":
        record.ignored["turn:move_away_from_source"] = "the caller moves the creature"
    elif move.kind == "choose_only_one":
        choose_one(move, out)
    else:
        raise Missing(f"turn:{move.kind}")
    out.defs.append(where("effect : EffectKind", {
        "id": f"⟨{base}⟩", "conditions": lst(["." + c for c in fail["conditions"]]), "expiry": rounds(fail["duration"]), "endsOn": "[.damaged]",
        "tethered": "true" if ends & tether else None, "perSource": "true"}))
    out.effects.append("effect")
    out.effect_names[str(base)] = [record.word.split("-", 1)[1]]
    channel(node, out, "action", {
        "targeting": ".creatures everybody (others := true)", **limits, "targetRequires": requires,
        "body": lst([f"{{ op := .saveRoll .{node['save']['ability']} {dc(node['save'], record)} }}", "{ op := .applyEffect effect .target, guard := .notSaved }"])})


COUNTERS = {"move": ".movement", "action": ".action", "bonus_action": ".bonusAction"}


def choose_one(move, out):
    """"On its turns it can do only one of the following: move, take an action, or take a Bonus Action." It says which when its turn
    starts: three answers, and the last one is what is left."""
    base, options = out.record.base, move["options"]
    if set(options) != set(COUNTERS):
        raise Missing("turn:choose_only_one(options)")
    names = [f"only{o.title().replace('_', '')}" for o in options]
    for k, (o, name) in enumerate(zip(options, names)):
        out.defs.append(where(f"{name} : EffectKind", {
            "id": f"⟨{base + 1 + k}⟩", "expiry": ".endOfTurn", "endsOn": "[.damaged]", "bars": lst([COUNTERS[p] for p in options if p != o])}))
        out.effects.append(name)
        out.effect_names[str(base + 1 + k)] = []
    for k, (o, name) in enumerate(zip(options, names)):
        out.defs.append(where(f"chooses{k + 1} : ReactionSpec", {
            "id": f"⟨{base + k}⟩", "magic": ".mundane", "trigger": ".turnStarts", "role": ".source",
            "requires": lst([f".hasEffect ⟨{base}⟩"] + [f".lacksEffect {n}.id" for n in names]), "aim": ".self",
            "compulsory": "true" if k == 2 else None, "body": f"[{{ op := .applyEffect {name} .target }}]"}))
        out.reactions.append(f"chooses{k + 1}")
        out.verbs.append((f"srd-{out.record.word}/{o.replace('_', '-')}", "reaction", base + k))


def tiers(amount):
    """Dice that grow with the level of the class."""
    if amount.kind != "threshold_tiers" or amount["axis"] != "class":
        raise Missing("amount:threshold_tiers")
    n, sides = amount["base"]["dice"], amount["base"]["dieSize"]
    steps = [(0, n, sides)] + [(t["atLevel"], t["override"]["dice"], sides) for t in amount["tiers"]]
    return "(.byLevel [" + ", ".join(f"({a}, {b}, {c})" for a, b, c in steps) + "])"


@maps("feature", "magic_action_area_save_damage_healing")
def lands_aid(node, out):
    record, base = out.record, out.record.base
    record.close(node["area"])
    record.ignored["area"] = "the caller names the creatures in it"
    damage, healing = node["damage"], node["healing"]
    damage.want("onSuccess", "half_damage")
    if damage["targetSelection"]["mode"] != "creatures_of_your_choice_in_area" or healing["targetSelection"]["mode"] != "one_creature_of_your_choice_in_area":
        raise Missing("target:other")
    record.cut("using it without hurting anybody")
    mark = f"{{ id := {base} }}"
    out.defs.append(where("blooms : ReactionSpec", {
        "id": f"⟨{base}⟩", "magic": ".mundane", "trigger": f"(.announced {base})", "role": ".source", "requires": f"[.unmarked {mark}]",
        "aim": f".each (.told (.inside ⟨{base}⟩))", "most": "some 1", "forced": "true",
        "body": lst([f"{{ op := .mark {mark} .source }}", f"{{ op := .heal {tiers(healing['amount'])} (.flat 0) }}"])}))
    out.reactions.append("blooms")
    out.words.append((f"healed-by-srd-{record.word}", f".inside ⟨{base}⟩"))
    channel(node, out, "action", {
        "targeting": ".creatures everybody",
        "shared": f"[{{ dice := {tiers(damage['amount'])}, type := .fixed .{damage['damageType']} }}]",
        "body": lst([f"{{ op := .saveDamage .{node['save']['ability']} {dc(node['save'], record)} }}", f"{{ op := .deed (.announce {base}) }}"])})


@maps("feature", "magic_action_healing_pool")
def preserve_life(node, out):
    pool, who = node["pool"], node["targetSelection"]
    node.want("perTargetCap", "half_hit_point_maximum")
    who.want("mode", "any_number"), who.want("includesSelf", True)
    if pool.kind != "class_level_multiplier" or pool["multiplier"] != 5 or who["stateFilter"] != ["bloodied"] or who["targetKinds"] != ["creature"]:
        raise Missing("feature:magic_action_healing_pool(pool)")
    channel(node, out, "action", {"targeting": ".creatures everybody", "pool": "some (.levels 5)", "targetRequires": "[.bloodied]",
                                  "body": "[{ op := .deed .share }]"})


@maps("feature", "steady_aim")
def steady_aim(node, out):
    record, base = out.record, out.record.base
    roll, speed = node["attackRoll"], node["speed"]
    roll.want("appliesTo", "next_attack_roll_current_turn"), roll.want("mode", "advantage"), speed.want("until", "end_of_current_turn")
    if node["activationCost"].kind != "bonus_action" or node["precondition"].kind != "no_movement_this_turn" or speed.kind != "set_to_zero":
        raise Missing("feature:steady_aim(other)")
    for k, (name, fields) in enumerate((("aimed", {"contribution": "{ attackModes := { adv := 1 } }", "endsOn": "[.attacks]"}), ("still", {"bars": "[.movement]"}))):
        out.defs.append(where(f"{name} : EffectKind", {"id": f"⟨{base + k}⟩", "expiry": ".endOfTurn", **fields}))
        out.effects.append(name)
        out.effect_names[str(base + k)] = [["steady-aim"], []][k]
    out.defs.append(where("action : ActionSpec", {
        "id": f"⟨{base}⟩", "magic": ".mundane", "requires": f"[.hasFeature ⟨{base}⟩, .unmoved]", "cost": "{ budget := { bonusActions := 1 } }",
        "targeting": ".self", "body": "[{ op := .applyEffect aimed .source }, { op := .applyEffect still .source }]"}))
    out.actions.append("action")
    out.verbs.append((f"srd-{record.word}", "action", base))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("feature", "bonus_action_healing_movement_rider")
def tactical_shift(node, out):
    """Second Wind with steps. Whoever has it can use the one or the other."""
    record, base = out.record, out.record.base
    unit, move = node["activatesWith"]["resourceUnitId"], node["movement"]
    move.want("maximum", "half_current_speed"), move.want("optional", True), move.want("opportunityAttacks", "does_not_provoke")
    if unit != "fighter_second_wind":
        raise Missing("feature:bonus_action_healing_movement_rider")
    record.ignored["movement:does_not_provoke"] = "the caller says when a step provokes (`reach-left`)"
    record.cut("half of another Speed than walking")
    wind = record.ids[unit][0]
    out.imports.add("Dnd.Content.FighterSecondWind")
    out.defs.append("/-- Second Wind, and up to half of the Speed. -/\ndef shift : ActionSpec :=\n  { Dnd.Content.FighterSecondWind.action with\n"
                    f"      id := ⟨{base}⟩, requires := [.hasFeature ⟨{base}⟩, .hasFeature ⟨{wind}⟩]\n"
                    "      body := Dnd.Content.FighterSecondWind.action.body ++ [{ op := .gain .movement (.halfSpeed .walk) }] }")
    out.actions.append("shift")
    out.verbs.append((f"srd-{record.word}", "action", base))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("feature", "brutal_strike")
def brutal_strike(node, out):
    """"If you use Reckless Attack, you can forgo any Advantage on one Strength-based attack roll of your choice on your turn." The
    caller says so with the attack (`@me:forgoes`)."""
    record, base = out.record, out.record.base
    chosen, damage, t = node["chosenAttackRoll"], node["damage"], node["trigger"]
    chosen.want("advantageForgone", True), chosen.want("attackMustNotHaveDisadvantage", True)
    reckless = record.ids[chosen["prerequisiteUnitId"]][0]
    t.want("on", "attack_hit"), damage.want("damageType", "same_as_attack")
    [one] = t["filter"]["anyOf"]
    one.want("attackAbility", "str"), one.want("turn", "your_turn")
    if t.kind != "attack_outcome" or damage.kind != "add_attack_damage_dice" or node["optionChoice"].kind != "choose_one" or node["optionChoice"]["maxOptions"] != 1:
        raise Missing("feature:brutal_strike(other)")
    dice = damage["dice"]
    out.defs.append(where("hamstrung : EffectKind", {"id": f"⟨{base}⟩", "expiry": ".startOfSource 1", "speed": "{ plus := -3 }"}))
    out.effects.append("hamstrung")
    out.effect_names[str(base)] = ["brutal-strike"]
    for k, o in enumerate(node["options"]):
        if o["target"].kind != "hit_target":
            raise Missing("feature:brutal_strike(target)")
        if o["id"] == "forceful_blow":
            for part in (o["forcedMovement"], o["selfMovement"]):
                record.close(part)
            record.ignored["effect:force_move"] = "places are not part of the model: the caller moves the creatures"
            # "You can then move up to half your Speed straight toward the target": steps that cost no movement, as the push does.
            body = ""
        elif o["id"] == "hamstring_blow":
            s = o["speedPenalty"]
            if (s["feet"], s["until"], s["stacking"]) != (15, "start_of_your_next_turn", "most_recent_only"):
                raise Missing("feature:brutal_strike(speed)")
            body = "{ op := .applyEffect hamstrung .target }"
        else:
            raise Missing(f"feature:brutal_strike({o['id']})")
        name = o["id"].replace("_blow", "")
        out.defs.append(where(f"{name} : ReactionSpec", {
            "id": f"⟨{base + k}⟩", "magic": ".mundane", "trigger": ".attackHit", "role": ".source",
            "requires": f"[.hasFeature ⟨{base}⟩, .hasEffect ⟨{reckless}⟩, .ownTurn]", "occasions": "[[.forgone, .ability .str]]", "aim": ".target",
            "cost": f"{{ budget := {{ extras := 1 }}, marks := [{{ id := {base} }}] }}",
            "alters": f"[.addPackets [{{ dice := .dice (.flat {dice['dice']}) {dice['dieSize']}, type := .weapon }}]]", "body": f"[{body}]"}))
        out.reactions.append(name)
        out.verbs.append((f"srd-{record.word}/{name}", "reaction", base + k))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))
