#!/usr/bin/env python3
"""One oracle case for each attack, breath and Multiattack of every translated stat block, two for its saving throws, and
one for each translated spell, weapon and armor. The case is made from the content record, not from the translation, and compares both engines.

  tools/port/bulk.py              all; writes oracle/bulk.tsv
  tools/port/bulk.py wolf fire    only cases whose name starts so, and changes no file

Every case that is skipped says why, by a code of `REASONS`, and every difference names its finding of `oracle/README.md` (`EXPLAINED`).

A target is chosen that resists or is immune to the damage types, so a wrong type shows in the Hit Points. A
first hit is a Critical Hit with all dice at 1. Then one roll just misses, and one just hits with all dice at 2. A spell is cast
with all dice at their highest face, so a wrong number or size of dice is out of bounds on one side.
"""
import functools
import json
import os
import re
import subprocess
import sys

from content import REPO, ROOT, commit, records
from core import HERE

CASES = os.path.join(ROOT, "oracle", ".logs", "bulk")


@functools.cache
def generated(name):
    """What `port.py --generate` wrote: `status`, `sheets`, `unasked`."""
    with open(os.path.join(ROOT, "oracle", f"{name}.generated.json"), encoding="utf8") as f:
        return json.load(f)


# Why a case is skipped. Nothing else is a reason: what the harness cannot do is an error of this file.
REASONS = {
    "no-owner-for-action": "The engine has no owner for this kind of action of a stat block (`missingSaveProcedureOwner`): breaths and other saves",
    "outside-battle": "Production keeps the spell out of the battle runtime, by `plans/unit-profile-coverage/unit-matrix.json` or by the engine's own verdict about the spell list",
    "creature-refused": "The engine refuses the whole stat block, because of something on it that it cannot run",
    "not-in-catalog": "The engine's catalog has no such record",
    "supported-not-offered": "Production says that it runs this, and the engine offers it nowhere",
    "no-translation": "Lean has no such record",
    "area-not-placed": "The engine wants a wall, or ground that hurts by the feet, placed with facts of its own, and the adapter has none for it (`NOT_PLACED`)",
    "harness": "The harness cannot play it. Should be 0",
}

# Spells whose area the adapter does not place. The rule is in both engines, and nothing here compares it.
NOT_PLACED = ("wall_of_fire", "wind_wall", "spike_growth")

# The differences that are explained in oracle/README.md, by the name of the case and its text. The others are news.
EXPLAINED = [(re.compile(name), re.compile(text), finding) for name, text, finding in [
    (r"command", r"- target1 has command; turn: target2", "F33"),
    (r"moonbeam", r"TS \[rejected: unexpected-input\]", "F18"),
    (r"mass-", r"TS \[rejected: unexpected-input\] Lean \[accepted\]", "F23"),
    (r"--casts-confusion", r"end & dice 4\": TS \[rejected: unexpected-input\] Lean \[accepted\]", "F35"),
    (r"^oni--saves", r"TS \[\] Lean \[target1.hp: 115 -> 119\]", "F26"),
    (r"^(balor--lightning-blade|will-o-wisp--shock)", r"Lean \[asks: dice 1d8\]", "F26"),
    (r"^rakshasa--more-saves", r"TS \[\+ ranger has concentrating\] Lean \[\]", "F22"),
    (r"^bard-font-of-inspiration", r"font-of-inspiration/slot-1\": TS \[rejected: not-available\]", "F25"),
    (r"^druid-lands-aid--itself", r"TS \[accepted; hero.hp: 5 -> 13\]", "F64"),
    (r"^fighter-tactical-mind", r"TS \[rejected: not-available\] Lean \[accepted; - hero has grappled", "F36"),
    (r"^species-elf-fey-ancestry", r"hypnotic-pattern hero & d20 2 17\": TS \[rejected: bad-roll-shape", "F30"),
    (r"^spell-spiritual-weapon", r"TS \[rejected: bad-dice", "F43"),
    (r"^shield-guardian--saves", r"TS \[\] Lean \[target1.hp: 138 -> 142\]", "F26"),
]]

# What a stat block leaves open is for the case to say.
CHOICES = {"half-dragon": "acid", "commoner": "athletics"}


def monster(name, sheet, init, **more):
    """An entry of the roster. `sheet` is a stat block: `brown_bear` or `brown-bear`."""
    sheet = sheet.replace("_", "-")
    return {"id": name, "sheet": "srd-" + sheet, "init": init, **({"with": {"choice": CHOICES[sheet]}} if sheet in CHOICES else {}), **more}


def advantage(sb):
    """Whether it has Advantage on its saves against spells, by the record."""
    return any(t.get("effect", {}).get("kind") in ("saving_throw_advantage_against_spell_or_other_magical_effect", "emanation_attack_roll_and_saving_throw_advantage")
               for t in sb.get("traits", []))


def attacks_with_advantage(sb, hurt, attack, bloodied=False):
    """Whether its attacks have Advantage, by the record: always, against a creature that is hurt, or while it is Bloodied itself."""
    kinds = traits_of(sb)
    return bool(kinds & {"emanation_attack_roll_and_saving_throw_advantage", "has_invisible_condition"}) or bloodied and bool(kinds & WHILE_BLOODIED) or hurt and (
        "attack_roll_advantage_against_creature_missing_hit_points" in kinds or attack.get("advantageWhen") == "target_is_missing_hit_points")


WHILE_BLOODIED = {"attack_roll_and_saving_throw_advantage_while_bloodied", "attack_roll_advantage_while_bloodied", "melee_attack_roll_advantage_while_bloodied"}


def traits_of(sb):
    return {t.get("effect", {}).get("kind") for t in sb.get("traits") or []}


def own_advantage(sb):
    """Without an aura."""
    return not any(t.get("effect", {}).get("kind") == "emanation_attack_roll_and_saving_throw_advantage" for t in sb.get("traits", []))


def d20(face, adv=False):
    """One die, or two with the one that counts. Then a roll with Disadvantage, or with none, would come out otherwise or be refused."""
    return f"d20 1 {face}" if adv else f"d20 {face}"


def usable(status, rid):
    return status[rid]["status"] in ("ported", "partial")


# The Black Pudding corrodes the weapon that hits it, which is text for the other engine (F26, `ask-corrosive-form`).
NO_TARGETS = ("stat_block_vampire", "stat_block_black_pudding")


SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"]


class Targets:
    """Translated monsters by what they resist."""

    def __init__(self, recs, status):
        self.all = []
        for rid, r in recs.items():
            if r["kind"] == "statBlock" and usable(status, rid) and rid not in NO_TARGETS:
                sb = r["statBlock"]
                hard = set(sb.get("immunities", {}).get("damageTypes", [])) | set(sb.get("resistances", {}).get("damageTypes", []))
                if "legendaryActions" in sb or any(e.get("procedure", {}).get("kind") in ("save", "spellcasting") for e in sb.get("actions", [])):
                    continue
                self.all.append((sb["hp"]["value"], rid.removeprefix("stat_block_"), hard, sb))

    def pick(self, types, kinds=(), other=None, big=60, conditions=(), size=None):
        """Tough, and sensitive to as many of the types as possible, but not immune to all of them."""
        def score(m):
            hp, name, hard, sb = m
            plain = not sb.get("immunities", {}).get("conditions") and not sb.get("traits")
            return (name != other, hp >= big, bool(hard & set(types)), plain, -hp)
        # F21: what brings a condition to somebody who is immune to it lasts in one engine and not in the other.
        fit = [m for m in self.all if (not kinds or m[3]["creatureType"] in kinds)
               and not set(conditions) & set(m[3].get("immunities", {}).get("conditions", []))
               and (size is None or isinstance(m[3]["size"], str) and SIZES.index(m[3]["size"]) <= SIZES.index(size))]
        return max(fit, key=score)


def dash(name):
    return name.lower().split(" (")[0].replace("'", "").replace(",", "").replace(" ", "-")


def dice(parts, face, factor=1):
    """`dice 1 1 1` for [(number, sides)], or nothing if nothing is rolled."""
    return "dice " + " ".join(str(min(face, s)) for n, s in parts for _ in range(n * factor)) if any(n for n, _ in parts) else None


def packets(node, out):
    """The dice of all damage nodes below `node` that belong to one blow, for the lowest slot and level 17."""
    if isinstance(node, list):
        for x in node:
            packets(x, out)
    elif node.get("kind") == "damage" and "timing" not in node:
        amount = node["amount"]
        e = amount.get("expr") or amount["base"]
        n = 4 if amount["kind"] == "threshold_tiers" else e["dice"]
        kind = node["damageType"] if isinstance(node["damageType"], str) else "fire"
        out.append((n, e["dieSize"], kind))
    elif node.get("kind") == "composite":
        packets(node["effects"], out)
    return out


DAMAGE = ("damage", "damage_with_alternative")


def rolled(hits, other=False):
    """The dice of the damage of a hit, or of what takes its place in a circumstance. Damage without dice asks nobody for a roll."""
    amounts = ((h["alternative"] if other and "alternative" in h else h)["amount"].get("expr", {"dice": 0, "dieSize": 1}) for h in hits)
    return [(a["dice"], a["dieSize"]) for a in amounts]


def edge(p, tsb):
    """The roll that is just enough to hit, and whether one less misses."""
    ac, bonus = tsb["ac"]["value"]["value"], p["attackBonus"]["value"]
    just = min(19, max(3, ac - bonus))
    return just, just + bonus - 1 < ac


def all_conditions(node):
    """Every condition that a hit brings, whatever the word for it."""
    if isinstance(node, dict):
        return ([node["condition"]] if isinstance(node.get("condition"), str) else []) + [c for v in node.values() for c in all_conditions(v)]
    return [c for v in node for c in all_conditions(v)] if isinstance(node, list) else []


def circumstances(sb, sheet, word, p, hits, targets, once):
    """The same attack where the record has another number or Advantage for it: after a charge, by or against a Bloodied creature, against
    somebody that it holds. A Critical Hit, and a turn later a roll that is just enough. `once`: it has to be recharged."""
    whens = {h["alternative"]["when"]["kind"] for h in hits if "alternative" in h}
    rider = next((h for h in p["onHit"] if h["kind"] == "straight_movement_rider"), None)
    types, parts, other = [h["damageType"] for h in hits], rolled(hits), rolled(hits, True)

    def case(name, dice_of, aim="target", adv=False, again=False, size=None, conditions=(), before=(), source=None, bonus=(), hurt=lambda hp: hp):
        """`adv` for the first attack, `again` for the one a turn later."""
        hp, target, _, tsb = targets.pick(types, other=sheet.replace("-", "_"), size=size, conditions=(*conditions, *all_conditions(p["onHit"])))
        foe = {"hp": hurt(hp)} if hurt(hp) != hp else {}
        me = {"hp": source} if source else {}
        blow = [f"{word} {aim}", d20(20, adv), dice(dice_of, 1, 2)]
        inputs = [*before, *([[*blow, *bonus]] if bonus else blow), "end"]
        if not once:
            blow = [f"{word} {aim}", d20(edge(p, tsb)[0], again), dice(dice_of, 2)]
            inputs += ["end", *([[*blow, *bonus]] if bonus else blow), "end"]
        return f"{sheet}--{word}-{name}", [monster("monster", sheet, 25, **me), monster("target", target, 5, team="party", **foe)], [i for i in inputs if i]

    always, half = attacks_with_advantage(sb, False, p), sb["hp"]["value"] // 2
    later = attacks_with_advantage(sb, True, p)
    if "source_is_bloodied" in whens or traits_of(sb) & WHILE_BLOODIED:
        adv, fells = attacks_with_advantage(sb, False, p, bloodied=True), next((h for h in p["onHit"] if h["kind"] == "apply_condition_if_target_size_at_most"), None)
        yield case("bloodied", other, adv=adv, again=adv or later or bool(fells), size=fells and fells["maxCreatureSize"], source=half)
    if "target_is_bloodied" in whens:
        yield case("bloodied", other, adv=later, again=later, hurt=lambda hp: hp // 2)
    if "source_moved_straight_toward_target" in whens:
        yield case("charged", other, aim=f"target:charged-{sheet}", adv=always, again=later)
    if rider:
        extra, bonus = rider.get("extraDamage"), []
        if "grantedAttackProcedureOrdinal" in rider:  # and another attack against who lies there, which the case makes in the same block
            q = next(e["procedure"] for e in sb["actions"] if e.get("procedureOrdinal") == rider["grantedAttackProcedureOrdinal"])
            bonus = [f"{dash(q['name'])}-after-charge", "d20 1 20", dice(rolled(q["onHit"]), 1, 2)]
        yield case("charged", parts + ([(extra["amount"]["expr"]["dice"], extra["amount"]["expr"]["dieSize"])] if extra else []), aim=f"target:charged-{sheet}", adv=always,
                   again=True, size=rider["maxCreatureSize"], bonus=bonus)  # it is still Prone a turn later
    if p.get("advantageWhen") == "target_is_grappled_by_source":
        holds = next((q for e in sb["actions"] if (q := e.get("procedure", {})).get("kind") == "attack_roll" and any(h["kind"] == "grapple_target" for h in q["onHit"])), None)
        if holds:
            size = next(h for h in holds["onHit"] if h["kind"] == "grapple_target").get("maxCreatureSize")
            grab = [f"{dash(holds['name'])} target", "d20 20", dice(rolled([h for h in holds["onHit"] if h["kind"] in DAMAGE]), 1, 2), "end", "end"]
            yield case("held", other, adv=True, again=True, size=size, conditions=["grappled"], before=[i for i in grab if i])


def monsters(recs, status, targets):
    for rid, r in recs.items():
        if r["kind"] != "statBlock" or not usable(status, rid):
            continue
        sb, sheet = r["statBlock"], rid.removeprefix("stat_block_").replace("_", "-")
        attacks = {}
        for e in sb.get("actions", []):
            if e["kind"] != "executable":
                continue
            p, word = e["procedure"], dash(e["procedure"]["name"])
            if p["kind"] == "attack_roll":
                hits = [h if h["kind"] in DAMAGE else {**h, "damageType": CHOICES[sheet]} for h in p["onHit"] if h["kind"] in (*DAMAGE, "damage_of_chosen_resistance_type")]
                parts = rolled(hits)
                hp, target, _, tsb = targets.pick([h["damageType"] for h in hits], other=rid.removeprefix("stat_block_"), conditions=all_conditions(p["onHit"]))
                attacks[e["procedureOrdinal"]] = (word, parts, target)
                roster = [monster("monster", sheet, 25), monster("target", target, 5, team="party")]
                aim = "target:far" if p["attackType"] == "ranged" else "target"
                moves = any(h["kind"] not in (*DAMAGE, "damage_of_chosen_resistance_type", "conditional_bonus_damage") for h in p["onHit"])
                first_round = p.get("advantageWhen") == "first_round_of_combat"
                fresh, later = (attacks_with_advantage(sb, hurt, p) for hurt in (False, True))
                if later and not fresh and not any(n for n, _ in parts):  # 1 point, of which a Resistance leaves nothing: the target is hurt from the start
                    fresh, roster[1]["hp"] = True, hp - 1
                hit = [f"{word} {aim}", d20(20, fresh or first_round), dice(parts, 1, 2)]
                inputs = [*hit, f"{word} {aim}", "end", "end"]
                save = next((h for h in p["onHit"] if h["kind"] == "target_saving_throw"), None)
                if save:
                    # The save fails, and what that does goes on for a round: damage when the turn of the target begins, a save when it ends.
                    burns = [(g["dice"], g["dieSize"]) for n in grants_with(save["onFail"], "turnStartDamage") for g in [n["turnStartDamage"]["amount"]["expr"]]]
                    again = bool(grants_with(save["onFail"], "repeatsSaveAt"))
                    starts = ["end", dice(burns, 1)] if burns else "end"
                    inputs = hit + ["d20 1", starts, ["end", "d20 1"] if again else "end", starts]
                elif any(h["kind"] == "start_burning" and "creaturesAreUnaffected" not in h for h in p["onHit"]):
                    inputs = hit + [["end", "dice 1"], "end"]  # the engine asks for the die before it says that the next turn has begun
                elif e["resourceRefs"]["kind"] != "none":
                    inputs = inputs[:4] + ["end"]  # what comes after is up to a Recharge die
                elif not moves:
                    # Just enough to hit, and one less.
                    just, misses = edge(p, tsb)
                    inputs += [f"{word} {aim}", d20(just - 1, later)] + ([] if misses else [dice(parts, 1)]) + [
                        "end", "end", f"{word} {aim}", d20(just, later), dice(parts, 2)]
                    if p["attackBonus"]["value"] + just < tsb["ac"]["value"]["value"]:
                        inputs.pop()
                else:
                    inputs = inputs[:4] + ["end"]
                yield f"{sheet}--{word}", roster, [i for i in inputs if i]
                if save and "onFailByFiveOrMore" in save:  # a failure by less, and what it does
                    yield f"{sheet}--{word}-close", roster, [i for i in [*hit, around(save["dc"], tsb, save["ability"])[0], "end", "end", "end"] if i]
                yield from circumstances(sb, sheet, word, p, hits, targets, e["resourceRefs"]["kind"] != "none")
            elif p["kind"] == "save" and p["onFail"]["kind"] == "damage":
                e2 = p["onFail"]["amount"]["expr"]
                hp, target, _, _ = targets.pick([p["onFail"]["damageType"]], other=rid.removeprefix("stat_block_"), big=200)
                roster = [monster("monster", sheet, 25)] + [monster(f"target{i}", target, 5 - i, team="party") for i in (1, 2)]
                yield f"{sheet}--{word}", roster, [[f"{word} target1 target2", dice([(e2["dice"], e2["dieSize"])], 1), "d20 1", "d20 20"],
                                                   "end"]
        for e in sb.get("actions", []):
            if e["kind"] == "executable" and e["procedure"]["kind"] == "multiattack":
                hp, target, _, _ = targets.pick([], other=rid.removeprefix("stat_block_"), big=100)
                roster = [monster("monster", sheet, 25), monster("target", target, 5, team="party")]
                inputs = ["multiattack"]
                for d in e["procedure"]["dispatches"]:
                    o = (d.get("procedureOrdinals") or [d["procedureOrdinal"]])[-1]
                    if o not in attacks:
                        inputs = []
                        break
                    for _ in range(d["count"]["value"]):
                        inputs += [f"{attacks[o][0]}-again target", d20(1, attacks_with_advantage(sb, False, {}))]
                if inputs:
                    yield f"{sheet}--multiattack", roster, inputs + [inputs[1], "end"]


def saves(recs, status):
    """The printed save bonuses. Of two of a kind one rolls just enough and the other one less, with two dice if its record gives it
    Advantage. Who has Legendary Resistance declines it after the failure. A step is left out if the target is immune to its
    condition (F21), and Entangle and Bane if everybody would make the save (F22)."""
    def two(bonus):
        enough = min(20, max(2, 17 - bonus))  # level 17 and a score of 16: DC 8 + 6 + 3
        return [d20(enough, adv), d20(enough - 1, adv), *declined]

    for rid, r in recs.items():
        if r["kind"] != "statBlock" or not usable(status, rid):
            continue
        sheet, sb = rid.removeprefix("stat_block_").replace("_", "-"), r["statBlock"]
        bonus = {m["ability"]: m["modifier"] for m in sb["savingThrowModifiers"]}
        pair = [monster(f"target{i}", sheet, 5 - i) for i in (1, 2)]
        caster = lambda name, init, *known: {"id": name, "sheet": "caster-" + name, "init": init, "with": {"spells": list(known), "cantrips": []}}
        both = "target1 target2"
        immune = sb.get("immunities", {}).get("conditions", [])
        adv = advantage(sb)
        declined = ["decline"] if any("Legendary Resistance" in t["name"] for t in sb.get("traits", [])) else []
        inputs = []
        for spell, ability, condition in (("blindness-deafness/deafened/3", "con", "deafened"), ("hold-monster/6", "wis", "paralyzed")):
            if condition not in immune:
                rolls = two(bonus[ability])
                # Who is paralyzed has no Aura of Authority.
                again = rolls[0] if own_advantage(sb) or condition != "paralyzed" else f"d20 {rolls[0].split()[-1]}"
                inputs += [[f"{spell} {both}", *rolls], "end"] + ([["end", again], ["end", again]] if bonus[ability] < -3 else ["end", "end", again])  # below -3 a 20 fails too
        if sb["hp"]["value"] > 8:
            inputs.append([f"fireball {both}", dice([(8, 6)], 1), *two(bonus["dex"])])
        yield f"{sheet}--saves", [caster("wizard", 25, "blindness-deafness", "hold-monster", "fireball")] + pair, inputs + ["end"]
        inputs = [[f"entangle {both}", *two(bonus["str"])]] if "restrained" not in immune else []
        yield f"{sheet}--more-saves", [caster("ranger", 25, "entangle"), caster("cleric", 24, "bane")] + pair, inputs + [
            "end", [f"bane {both}", *two(bonus["cha"])]]


def spells(recs, status, targets, sheets):
    for rid, r in recs.items():
        if r["kind"] != "spell" or not usable(status, rid):
            continue
        word, m = rid.replace("_", "-"), r["mechanics"]
        # The engine wants more choices for a Sorcerer or a Druid than the adapter makes.
        who = next((c for c in ("caster-wizard", "caster-cleric", "caster-bard", "caster-paladin", "caster-ranger", "caster-warlock",
                                "caster-druid", "caster-sorcerer") if word in sheets[c]["spells"] + sheets[c]["cantrips"]), None)
        if m["castingTime"]["kind"] == "reaction" or "trigger" in m["castingTime"]:
            continue  # it answers something. The hand-written cases have those
        if who is None:  # no class of the sheets has it up to level 5. The engine does not mind who has prepared it
            who = "caster-cleric"
        caster = {"id": "caster", "sheet": who, "init": 25,
                  "with": {"spells": [word] if m["level"] else [], "cantrips": [] if m["level"] else [word]}}
        for slot in ([None] if m["level"] == 0 else [None, 9]):
            if slot and (len(sheets[who]["slots"]) < 9 or m["level"] == 9):
                continue
            slots = sheets[who]["slots"]
            if m["level"] and slot is None and not slots[m["level"] - 1]:
                slot = next(i + 1 for i, n in enumerate(slots) if n and i >= m["level"])  # a Warlock has slots of one level
            more = slots[(slot or m["level"]) - 1] if m["level"] else 9
            roster, inputs = casting(r, targets, caster, slot, f"/{slot}" if slot else "", {"wizard": "int", "cleric": "wis", "druid": "wis", "ranger": "wis"}.get(sheets[who]["class"], "cha"), bonus=9, casts=more)
            yield f"spell-{word}" + ("-slot9" if slot == 9 else ""), roster, inputs


def monster_spells(recs, status, targets):
    """Each spell of a stat block, with its own DC and attack bonus."""
    for rid, r in recs.items():
        if r["kind"] != "statBlock" or not usable(status, rid):
            continue
        sheet = rid.removeprefix("stat_block_").replace("_", "-")
        for e in r["statBlock"].get("actions", []):
            for group in e.get("procedure", {}).get("groups", []):
                for s in group["spells"]:
                    spell = recs.get(s["spellId"])
                    if spell is None or "restriction" in s or not usable(status, s["spellId"]) or spell["mechanics"]["castingTime"]["kind"] == "reaction" \
                            or "deathAftermath" in spell["mechanics"] or f"casting {s['spellId']}, which has no translation" in status[rid].get("cut", []):
                        continue
                    if spell["mechanics"]["level"] == 0 and '"damage"' in json.dumps(spell):
                        continue  # its dice depend on the level of the caster
                    attack = e["procedure"].get("spellAttackBonus", {}).get("value")
                    roster, inputs = casting(spell, targets, monster("caster", sheet, 25), s.get("castAtLevel"), "", e["procedure"]["ability"], bonus=attack, casts=9 if group["kind"] == "at_will" else 1,
                                             dc=e["procedure"].get("spellSaveDc", {}).get("dc", 17))
                    yield f"{sheet}--casts-{s['spellId'].replace('_', '-')}", roster, inputs


def many(selection, slot, level):
    """How many targets a spell has whose rays or darts may go to the same one."""
    n = selection["count"]
    if n["kind"] == "threshold_tiers":
        return [n["base"], *(t["value"] for t in n["tiers"])][-1]  # level 17
    return n["base"] + (n["perSlotAboveBase"] * (slot - level) if slot else 0)


def casting(r, targets, caster, slot, suffix, ability, bonus=None, casts=1, dc=17, prefix=""):
    """The roster and the inputs of a case that casts the spell with a slot of that level. An attack that does damage and nothing else is made
    three times, as far as `casts` goes: a Critical Hit, a roll that just hits and one that just misses, with that `bonus`."""
    word, m = r["id"].replace("_", "-"), r["mechanics"]
    phases = m.get("phases") or ([m["initialPhase"]] if "initialPhase" in m else [])
    first = phases[0] if phases else {"kind": "ongoing"}
    attachment = (first.get("attachment") or m.get("attachment") or {})
    attachment = attachment.get("value", attachment)
    selection = attachment.get("selection", {})
    if r["id"] == "magic_weapon":  # its target is a thing in somebody's hand: the dagger of the caster
        attachment, selection = {"kind": "target"}, {"disposition": "willing"}
    area = attachment.get("kind") == "area"
    # An attack whose target is the middle of a burst (Ice Knife).
    burst = phases[1] if len(phases) > 1 and '"on_primary_target"' in json.dumps(phases[1]) else None
    hits = packets(first.get("onHit", []) if first["kind"] == "attack_roll" else [first["onFail"]] if first["kind"] == "save_gate" else [], [])
    kinds = selection.get("typeFilter", [])
    _, target, _, sb = targets.pick([t for _, _, t in hits], kinds, big=20 if kinds else 200, conditions=conditions_of(m))
    adv, team = advantage(sb), "party" if caster["sheet"].startswith("srd-") else "foes"
    roster = [caster] + [monster(f"target{i}", target, 5 - i, team=team) for i in (1, 2)]
    if r["id"] == "warding_bond":  # a willing creature, and not the caster
        roster[0], roster[1] = {**caster, "team": "party"}, {**roster[1], "team": "party"}
    if "zero_hp_not_dead" in selection.get("stateFilter", []):
        roster[1] = {"id": "target1", "sheet": "fighter5", "init": 4, "hp": 0, "team": team, "with": {"content": True}}
    rays = many(selection, slot, m["level"]) if selection.get("repeatsAllowed") else 0
    if attachment.get("kind") in ("self", "location", "object", "spell_spatial_manifestation") or area and generated("status")[r["id"]].get("priceOnly"):
        aims = ""
    elif rays:
        aims = " " + " ".join(f"target{1 + i % 2}" for i in range(rays))
    elif selection.get("disposition") == "willing":
        aims = " caster"
    else:
        aims = " target1 target2" if area and phases else "" if area else " target1"
    if burst:
        aims += f" @target2:in-srd-{word}.{ability}" + (f"/{slot}" if slot and slot > m["level"] else "")
    choice = choice_of(m)
    spell = prefix + word + (f"/{choice}" if choice else "") + suffix + aims
    low, enough = around(dc, sb, (burst or first).get("ability", "con"))
    block, parts = [spell], []
    if hits:
        parts = grown(first, hits, slot, m["level"])
        block.append(dice(parts, 99, 2 if first["kind"] == "attack_roll" else 1))
    if first["kind"] == "attack_roll":
        block.insert(1, "d20 20")
        just = min(19, max(2, sb["ac"]["value"]["value"] - (bonus or 0)))
        # The other rays: one just hits and the rest just miss.
        block += [x for i in range(1, rays) for x in ([f"d20 {just}", dice(parts, 1)] if i == 1 else [f"d20 {just - 1}"])]
        if burst:
            block += [low, enough, dice(grown(burst, packets([burst["onFail"]], []), slot, m["level"]), 1)]
    elif first["kind"] == "save_gate":
        block += [low] + ([enough] if area else [])
    elif rays:
        block += [f"dice {1 + i % 4}" for i in range(rays)]
    elif any(e["kind"] in ("heal_hp", "grant_temp_hp") and "amount" in e for e in first.get("effects", [])):
        a = next(e for e in first["effects"] if e["kind"] in ("heal_hp", "grant_temp_hp"))["amount"]
        base = a.get("base") or a.get("expr", {})
        n = base.get("dice", 0) + (a.get("perLevel", {}).get("dice", 0) * (slot - m["level"]) if slot else 0)
        if n:
            block.append(dice([(n, base["dieSize"])], 99))
        if area and n:
            block.append(block[-1])
        for t in roster[1:]:
            t["hp"] = 10
    if '"make_weapon_attack"' in json.dumps(first):  # True Strike with the dagger of the sheet, and its dice of level 17
        roster[1] = monster("target1", "ogre", 4, team=team)
        block = [f"{word}/{choice} target1", "d20 20", dice([(1, 4), (3, 6)], 99, 2)]
    inputs = [block, "end", "end"]
    if "force_drop_item" in json.dumps(m):
        inputs = [block, ["end", "move"], "end"]  # what fails the save flees when its turn begins
    if r["id"] == "confusion":
        inputs = [block, ["end", "dice 4"], ["end", d20(20, adv)]]  # its d10, and its save at the end of the turn
    simple = first["kind"] == "attack_roll" and not rays and not burst and bonus is not None and all(h["kind"] == "damage" and "timing" not in h for h in first["onHit"]) and choice is None
    if simple and casts > 1:
        inputs += ["end", [spell, f"d20 {just}", dice(parts, 1)]]
        if casts > 2:
            inputs += ["end", "end", "end", [spell, f"d20 {just - 1}"], "end"]
    return roster, inputs


def grown(phase, hits, slot, level):
    """The dice of a phase with a slot of that level."""
    nodes = []
    collect(phase, nodes)
    return [(n + (a.get("perLevel", {}).get("dice", 0) * (slot - level) if slot and a["kind"] == "linear_per_level" else 0), s) for (n, s, _), a in zip(hits, nodes)]


def conditions_of(node):
    """All conditions that a spell brings."""
    if isinstance(node, dict):
        own = [node["condition"]] if node.get("kind") == "apply_condition" and isinstance(node["condition"], str) else []
        return own + [c for v in node.values() for c in conditions_of(v)]
    return [c for v in node for c in conditions_of(v)] if isinstance(node, list) else []


def choice_of(node):
    """The first option of a choice that the caster makes."""
    if isinstance(node, dict):
        if node.get("kind") == "choose":
            return node["from"][0]
        if node.get("kind") == "choice":
            first = node["options"][0]
            if isinstance(first, dict):  # the shapes of a wall are objects
                first = first.get("id") or first.get("kind") or first.get("name")
            return first.replace("_", "-")
        if node.get("kind") == "choice_table":
            return node["options"][0]["id"]
        if "damageTypeChoice" in node:
            return node["damageTypeChoice"][0]
        if node.get("kind") == "choose_effect_mode":
            return node["options"][0]["id"]
        if isinstance(node.get("damageType"), dict) and node["damageType"].get("kind") == "hole":
            return node["damageType"]["value"]["options"][0]
        if node.get("kind") == "compelled_target_next_turn":
            return "halt"  # `port-command-grovel` has the order that the engines carry out at different times (F33)
        return next((c for v in node.values() if (c := choice_of(v))), None)
    if isinstance(node, list):
        return next((c for v in node if (c := choice_of(v))), None)
    return None


def equipment(recs, status, targets):
    """Each weapon in the hands of a Fighter, in the ways that the record has, and each armor on its back."""
    for rid, r in recs.items():
        if not usable(status, rid) or r["kind"] not in ("weapon", "armor"):
            continue
        base = {"content": True, "features": ["extra-attack"], "uses": {}, "armor": "chain_mail", "abilities": [16, 14, 14, 10, 10, 10]}
        _, target, _, _ = targets.pick([r["damage"]["damageType"]] if r["kind"] == "weapon" else [])
        enemy = {"id": "target", "sheet": "srd-" + target.replace("_", "-"), "init": 5}
        if r["kind"] == "armor":
            f = r["acFormula"]
            ac = f["ac"] if f["kind"] == "heavy_fixed" else f["base"] + 1
            abilities = [14, 12, 14, 10, 10, 10]
            yield rid.replace("_", "-"), [{"id": "fighter", "sheet": "fighter5", "init": 25,
                   "with": {**base, "armor": rid.removeprefix("armor_"), "weapon": "mace", "ac": ac, "abilities": abilities}}, enemy], ["end"]
            continue
        props = {p["kind"]: p for p in r.get("properties", [])}
        ways = [("one_handed", None, r["damage"])]
        if "two_handed" in props:
            ways = [("two_handed", None, r["damage"])]
        if "versatile" in props:
            ways.append(("two_handed", "two-handed", props["versatile"]["damage"]))
        far = ":far" if r["usage"] == "ranged" else ""
        for grip, use, damage in ways:
            # A blowgun rolls nothing for its damage.
            parts = [(damage["dice"], damage["dieSize"])] if damage["kind"] == "dice" else []
            rolled = lambda *how: [dice(parts, *how)] if parts else []
            more = {"grip": grip, "weapon": rid.removeprefix("weapon_")}
            if "ammunition" in props:
                more["ammunition"] = props["ammunition"]["ammunition"]
            if use or "finesse" in props:
                more["weaponUse"] = use or "str"
            twice = [] if "thrown" in props and far else ["end", "end", f"attack target{far}", "d20 19", *rolled(1)]  # it is gone
            yield rid.replace("_", "-") + (f"-{use}" if use else ""), [
                {"id": "fighter", "sheet": "fighter5", "init": 25, "with": {**base, **more}}, enemy], [
                f"attack target{far}", "d20 20", *rolled(99, 2)] + twice


ATTACKER = "animated_armor"  # AC 18, so that a roll can just miss


def items(recs, status, targets, sheets):
    """Each magic item on somebody who shows what it does. A worn one is on a Fighter who attacks, is hit critically and saves twice against a
    Fireball of DC 17, with rolls that are just enough and one less. A potion is drunk, and given to somebody else. A wand casts."""
    foe = recs["stat_block_" + ATTACKER]["statBlock"]
    slam = next(e["procedure"] for e in foe["actions"] if e.get("procedure", {}).get("kind") == "attack_roll")
    for rid, r in recs.items():
        if r["kind"] == "shield" and usable(status, rid):
            yield from worn(recs, targets, rid.replace("_", "-"), rid.replace("_", "-"), {}, slam)
        if r["kind"] not in ("magic_item", "armor_template", "weapon_template", "shield_template") or not usable(status, rid):
            continue
        name = rid.removeprefix("magic_item_").replace("_", "-")
        cut = {c.split(",")[0].removeprefix("casting ") for c in status[rid].get("cut", []) if c.endswith("which has no translation")}
        for v in r.get("variants", [None]):
            magic = v["magic"] if v else r
            word = v["id"].removeprefix("magic_item_").replace("_", "-") if v else name
            case = name if word == name else f"{name}--{word}"
            text, m = json.dumps(magic), magic["mechanics"]
            if m["family"] == "spellcasting_charge_pool":
                yield from wand(recs, targets, name, m, cut)
            elif m["family"].startswith("consumable_"):
                yield from potion(recs, targets, case, word, m, slam)
            elif m["family"] == "shared_charge_pool":
                save = m["activations"][0]["phase"]
                _, target, _, sb = targets.pick([], conditions=[save["onFail"]["condition"]], big=100)
                low, enough = around(save["dc"]["dc"], sb, save["ability"])
                yield case, [holder("caster-wizard", word, {word: m["pool"]["cap"]["uses"]}), monster("target1", target, 5, team="foes")], [
                    [f"{word} target1", low], "end", ["end", low], "end", ["end", enough], "end"]
            else:
                yield from worn(recs, targets, case, word, m, slam)


def holder(sheet, item, uses, **more):
    base = {"content": True, "items": [item], "uses": uses}
    fighter = {"features": ["extra-attack"], "armor": more.pop("armor", "chain_mail"), "abilities": [16, 14, 14, 10, 10, 10]} if sheet == "fighter5" else {"spells": [], "cantrips": []}
    return {"id": "holder", "sheet": sheet, "init": 25, "team": "party", **{k: v for k, v in more.items() if k == "hp"},
            "with": {**base, **fighter, **{k: v for k, v in more.items() if k != "hp" and v is not None}}}


def around(dc, sb, ability):
    """The rolls of a save that are one too low and just enough."""
    bonus = next(s["modifier"] for s in sb["savingThrowModifiers"] if s["ability"] == ability)
    return d20(min(20, max(1, dc - bonus - 1)), advantage(sb)), d20(min(20, max(1, dc - bonus)), advantage(sb))


def grants_of(node, kind):
    """All objects of that kind below `node`."""
    if isinstance(node, dict):
        return ([node] if node.get("kind") == kind else []) + [x for v in node.values() for x in grants_of(v, kind)]
    return [x for v in node for x in grants_of(v, kind)] if isinstance(node, list) else []


def grants_with(node, field):
    """All objects below `node` that have that field."""
    if isinstance(node, dict):
        return ([node] if field in node else []) + [x for v in node.values() for x in grants_with(v, field)]
    return [x for v in node for x in grants_with(v, field)] if isinstance(node, list) else []


def number(node, on):
    """The sum of the fixed bonuses to a roll."""
    return sum(g["delta"]["dice"] for g in grants_of(node, "modify_roll_numeric") if on in g["on"] and g["delta"]["dieSize"] == 1)


def strikes(m, adv=False, extra="", more=()):
    """Two attacks of the Fighter against AC 18, the first one just enough and the second one short of it, with what the item gives."""
    strength = max([16] + [g["value"] for g in grants_of(m, "set_ability_score") if g["ability"] == "str"])
    just = min(19, max(2, 18 - 3 - (strength - 10) // 2 - number(m, "attack_roll") - (int(extra or 0))))
    tail = f" {extra}" if extra else ""
    return ["attack armor", d20(just, adv) + tail, " ".join(["dice 5", *more]), "attack-again armor", f"d20 {just - 1}{tail}"]


def biter(recs, targets, kind):
    """A creature with an attack that does damage of that type, and the inputs of a hit."""
    fit = []
    for _, name, _, sb in targets.all:
        for e in sb.get("actions", []):
            p = e.get("procedure", {})
            if p.get("kind") == "attack_roll" and p["attackType"] == "melee" and all(h["kind"] == "damage" for h in p["onHit"]) and "advantageWhen" not in p:
                if any(h["damageType"] == kind for h in p["onHit"]) and attacks_with_advantage(sb, False, p) == attacks_with_advantage(sb, True, p):
                    fit.append((attacks_with_advantage(sb, True, p), len(p["onHit"]), sum(h["amount"].get("expr", {}).get("dice", 0) for h in p["onHit"]), name, p))
    if not fit:
        return None, []
    adv, _, _, name, p = min(fit, key=lambda f: f[:4])
    parts = [(h["amount"]["expr"]["dice"], h["amount"]["expr"]["dieSize"]) for h in p["onHit"] if "expr" in h["amount"]]
    return name, [f"{dash(p['name'])} holder", d20(19, adv), *([dice(parts, 9)] if parts else [])]


def defended(m, choice):
    """The damage types that an item protects from."""
    out = [g["damageType"] for g in grants_of(m, "grant_resistance") + grants_of(m, "grant_damage_immunity")]
    return ["fire" if isinstance(t, dict) and t.get("kind") == "all_damage_types" else choice if isinstance(t, dict) else t for t in out]


def worn(recs, targets, case, word, m, slam):
    choice = choice_of(m) if grants_of(m, "grant_resistance") else None
    item = word + (f"/{choice}" if choice else "")
    if any(g["ability"] == "int" for g in grants_of(m, "set_ability_score")):
        roster, inputs = casting(recs["fireball"], targets, {**holder("caster-wizard", item, {}), "with": {"items": [item], "spells": ["fireball"], "cantrips": []}}, None, "", "int", dc=18)
        yield case, roster, inputs
        return
    bare = {"armor": None, "ac": 12} if grants_of(m, "unarmored") else {}  # `ask-bracers-armor` has it over an armor
    roster = [holder("fighter5", item, {}, **bare), monster("armor", ATTACKER, 9, team="foes"),
              {"id": "wizard", "sheet": "caster-wizard", "init": 5, "team": "foes", "with": {"spells": ["fireball"], "cantrips": []}}]
    hit = [(h["amount"]["expr"]["dice"], h["amount"]["expr"]["dieSize"]) for h in slam["onHit"]]
    enough = 17 - 2 - number(m, "saving_throw")
    fire = lambda face: [["fireball holder", dice([(8, 6)], 2), f"d20 {face}"]]
    crit = [f"{dash(slam['name'])} holder", "d20 20", dice(hit, 1, 1 if grants_of(m, "suppress_incoming_critical_hit") else 2)]
    name, bite = biter(recs, targets, next(iter(defended(m, choice)), None))
    if name:
        roster.append(monster("biter", name, 3, team="foes"))
        bite = [*bite, "end"]
    yield case, roster, [*strikes(m), "end", *crit, "end", *fire(enough), "end", *bite, "end", "end", *fire(enough - 1), "end"]


def potion(recs, targets, case, word, m, slam):
    choice = choice_of(m) if any(isinstance(g["damageType"], dict) and g["damageType"].get("kind") == "hole" for g in grants_of(m, "grant_resistance")) else None
    item = word + (f"/{choice}" if choice else "")
    spell = next(iter(grants_of(m, "effect_of_spell")), {})
    answers, extra, more = [], "", ()
    if m["family"] == "consumable_healing":
        answers = [dice([(m["amount"]["expr"]["dice"], m["amount"]["expr"]["dieSize"])], 2)]
    elif m["family"] == "consumable_poison":
        e = m["damage"]["amount"]["expr"]
        answers = [f"d20 {m['savingThrow']['dc']['dc'] - 5 - 1}", dice([(e["dice"], e["dieSize"])], 1)]  # Constitution 14 and proficiency
    if spell.get("spellId") == "bless":
        extra = "+1"
    elif spell.get("spellId") == "enlarge_reduce":
        more = ("2",)
    invisible = any(g["condition"] == "invisible" for g in grants_of(m, "apply_condition"))
    poisoned = m["family"] == "consumable_poison"
    attack = strikes(m, invisible, extra, more)
    if spell.get("modeId") == "reduce":  # Lean rolls the d4 that is taken away first, and the engine both at once
        attack = [[*attack[:2], "dice 2", "dice 2"], *attack[3:]]
    if poisoned:  # Disadvantage
        attack = [re.sub(r"^d20 (\d+)$", r"d20 \1 20", i) for i in attack]
    name, bite = biter(recs, targets, next(iter(defended(m, choice)), None))
    foes = [monster("armor", ATTACKER, 9, team="foes")] + ([monster("biter", name, 3, team="foes")] if name else [])
    drink = [[f"{item} holder", *answers]]
    yield case, [holder("fighter5", item, {word: 1}, hp=12), *foes], drink + attack + ["end", "end", *([*bite, "end"] if name else []), f"{item} holder", "end"]
    if name is None and not poisoned:
        friend = {"id": "friend", "sheet": "fighter1", "init": 20, "hp": 3, "team": "party"}
        yield f"{word}--given" if case == word else f"{case}-given", [holder("fighter5", item, {word: 1}), friend, *foes], [
            [f"{item} friend", *answers], "end", "end", "end"]


def wand(recs, targets, name, m, cut):
    """Each spell of the item at its lowest and at its highest level, with the item's own DC."""
    charges = m["pool"]["cap"]["uses"]
    sheet, ability = ("caster-cleric", "wis") if name == "staff-of-healing" else ("caster-wizard", "int")
    for c in m["castings"]:
        spell = recs[c["spellId"]]
        if c["spellId"] in cut:
            continue
        for level in sorted({c["castLevels"]["minimum"], c["castLevels"]["maximum"]}):
            up = level if level > c["castLevels"]["minimum"] else None
            roster, inputs = casting(spell, targets, holder(sheet, name, {name: charges}), level, f"/{up}" if up else "", ability,
                                     dc=c.get("saveDc", {}).get("dc", 17), prefix=name + ".")
            yield f"{name}--{c['spellId'].replace('_', '-')}" + (f"-{up}" if up else ""), roster, inputs


# ---------------------------------------------------------------- class features, feats, species traits, masteries

FULL = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], *[[4, 3, 3, 3, 2, 1]] * 2, *[[4, 3, 3, 3, 2, 1, 1]] * 2, *[[4, 3, 3, 3, 2, 1, 1, 1]] * 2, [4, 3, 3, 3, 2, 1, 1, 1, 1]]
PACT = [[1], [2], [0, 2], [0, 2], [0, 0, 2], [0, 0, 2], [0, 0, 0, 2], [0, 0, 0, 2], [0, 0, 0, 0, 2], [0, 0, 0, 0, 2], *[[0, 0, 0, 0, 3]] * 6, *[[0, 0, 0, 0, 4]] * 4]
BODY = {"barbarian": ("barbarian1", 12, ("str", "con")), "fighter": ("fighter5", 10, ("str", "con")), "monk": ("rogue5", 8, ("str", "dex")), "rogue": ("rogue5", 8, ("dex", "int")),
        "bard": ("caster-bard", 8, ("dex", "cha")), "cleric": ("caster-cleric", 8, ("wis", "cha")), "druid": ("caster-druid", 8, ("int", "wis")),
        "paladin": ("caster-paladin", 10, ("wis", "cha")), "ranger": ("caster-ranger", 10, ("str", "dex")), "sorcerer": ("caster-sorcerer", 6, ("con", "cha")),
        "warlock": ("caster-warlock", 8, ("wis", "cha")), "wizard": ("caster-wizard", 6, ("int", "wis"))}
SCORES = {"barbarian": [16, 14, 14, 10, 10, 10], "fighter": [16, 14, 14, 10, 10, 10], "monk": [16, 16, 14, 10, 16, 10], "rogue": [10, 16, 14, 12, 10, 10]}
SUBCLASS = {"barbarian": "barbarian_path_of_the_berserker", "bard": "bard_college_of_lore", "cleric": "cleric_life_domain", "druid": "druid_circle_of_the_land", "fighter": "fighter_champion",
            "monk": "monk_warrior_of_the_open_hand", "paladin": "paladin_oath_of_devotion", "ranger": "ranger_hunter", "rogue": "rogue_thief", "sorcerer": "sorcerer_draconic_sorcery",
            "warlock": "warlock_fiend_patron", "wizard": "wizard_evoker"}
ABILITIES = ("str", "dex", "con", "int", "wis", "cha")


class Person:
    """A character of one class at one level. Lean gets the features that the case names, and the engine has all that the class brings, so a feature
    that is not in the model and shows in the battle is a difference."""

    def __init__(self, cls, level, words=(), **more):
        base, die, self.saves = BODY[cls]
        self.cls, self.level = cls, level
        self.scores = list(more.pop("abilities", SCORES.get(cls, [10, 14, 14, 16, 16, 16])))
        con, dex, wis = self.mod("con"), self.mod("dex"), self.mod("wis")
        ac = {"barbarian": 10 + dex + con, "fighter": 16, "monk": 10 + dex + wis}.get(cls, 10 + dex)
        self.entry = {"id": "hero", "sheet": base, "init": 25, "team": "party"}
        self.sheet = {"content": True, "class": cls, "level": level, "abilities": self.scores, "saves": list(self.saves), "ac": ac, "uses": {}, "speed": 30,
                      "maxHp": die + con + (level - 1) * (die // 2 + 1 + con), "features": list(words)}
        if cls == "monk":
            self.sheet.update(weapon="quarterstaff", weaponUse="two-handed", grip="two_handed")
            self.sheet["speed"] = 30 + (0 if level < 2 else 10 + 5 * ((level - 2) // 4))
        if cls in ("fighter",):
            self.sheet["armor"] = "chain_mail"
        if base.startswith("caster-"):
            slots = PACT[level - 1] if cls == "warlock" else FULL[(level - 1) // 2 if cls in ("paladin", "ranger") else level - 1]
            self.sheet.update(spells=[], cantrips=[], slots=slots)
        for k in ("hp", "tempHp"):
            if k in more:
                self.entry[k] = more.pop(k)
        self.sheet.update(more)
        # What the class has besides, asks about, and this case leaves aside.
        self.sheet["without"] = [w for w in ("stunning-strike", "divine-smite", "deflect-attacks", "uncanny-dodge", "hellish-rebuke", "cutting-words", "cutting-words.damage", "sneak-attack") if w not in words]
        self.entry["with"] = dict(self.sheet)

    def mod(self, ability):
        return (self.scores[ABILITIES.index(ability)] - 10) // 2

    @property
    def prof(self):
        return 2 + (self.level - 1) // 4

    @property
    def attack(self):
        """The attack bonus with the weapon of the sheet: a dagger or a shortsword goes by Dexterity."""
        weapon = self.sheet.get("weapon", {"fighter": "longsword", "barbarian": "longsword", "rogue": "shortsword"}.get(self.cls, "dagger"))
        return self.prof + self.mod("dex" if weapon in ("dagger", "shortsword", "shortbow", "light_crossbow") else "str")

    def saves_at(self, dc, ability, more=0):
        aura = max(1, self.mod("cha")) if "aura-of-protection" in self.sheet["features"] else 0
        return min(20, max(1, dc - self.mod(ability) - (self.prof if ability in self.saves else 0) - more - aura))


OGRE_AC, OGRE_HIT = 11, 6


def ogre(init=9, **more):
    return monster("ogre", "ogre", init, team="foes", **more)


def friend_of(name="friend", init=20, hp=None, **more):
    return {"id": name, "sheet": "fighter5", "init": init, **({"hp": hp} if hp else {}), "team": "party", "with": {"content": True, "features": [], "uses": {}, **more}}


def mage(*known, init=5):
    return {"id": "mage", "sheet": "caster-wizard", "init": init, "team": "foes", "with": {"spells": list(known), "cantrips": []}}


def battery(p, swings=1, dex=False, wis=False, con=False, bonus=0, half=None):
    """What a passive feature can change: Hit Points, Armor Class and Speed (the first line of the log), the attacks of an Attack action, just enough to hit it, and the
    edge of three saves. `dex`, `wis`, `con`: with Advantage."""
    # A character of level 1 does not live through the blows of an ogre.
    foe, name, word, hits, roll, foe_ac = (ogre(), "ogre", "greatclub", OGRE_HIT, "dice 1 1", OGRE_AC) if p.level > 1 else (monster("camel", "camel", 9, team="foes"), "camel", "bite", 4, "dice 1", 10)
    just, ac = max(2, foe_ac - p.attack - bonus), p.sheet["ac"]
    # The Martial Arts die, which grows beyond the dice of the staff, has no translation: a Monk of a higher level only misses here.
    weak = p.cls == "monk" and p.level >= 11
    strokes = [x for i in range(swings) for x in ([f"attack-again {name}" if i else f"attack {name}", f"d20 {1 if weak else just - (i % 2)}"] + (["dice 1"] if i % 2 == 0 and not weak else []))]
    two = lambda n, adv: f"d20 1 {n}" if adv else f"d20 {n}"
    # The other one in the fire fails, so that there is damage to roll also when Evasion leaves none.
    fire = lambda n: [f"fireball hero {name}", dice([(8, 6)], 1), two(n, dex), "d20 1"]
    last = fire(p.saves_at(17, "dex") - 1)[:3]
    last[0] = "fireball hero"
    inputs = [*strokes, f"attack-again {name}", "move", "end", f"{word} hero", f"d20 {ac - hits}", roll, "end", fire(p.saves_at(17, "dex")), "end",
              "end", f"{word} hero", f"d20 {ac - hits - 1}", "end", ["blindness-deafness/deafened/3 hero", two(p.saves_at(17, "con"), con)], "end",
              "end", "end", ["hold-person/4 hero", two(p.saves_at(17, "wis"), wis)], "end", "end", "end", ["hold-person/5 hero", two(p.saves_at(17, "wis") - 1, wis)],
              "end", ["end", two(20, wis)], "end", last]
    return [p.entry, foe, mage("fireball", "blindness-deafness", "hold-person")], inputs


def passives(cls, level):
    """The words of the translated features that change numbers of a character of that level, so that Lean has them as well."""
    out = []
    if level >= 5 and cls in ("barbarian", "monk", "paladin", "ranger", "fighter"):
        out.append("three-extra-attacks" if cls == "fighter" and level >= 20 else "two-extra-attacks" if cls == "fighter" and level >= 11 else "extra-attack")
    if cls == "barbarian":
        out += ["unarmored-defense"] + (["fast-movement"] if level >= 5 else []) + (["danger-sense"] if level >= 2 else [])
    if cls == "monk":
        out += ["unarmored-defense"] + (["evasion"] if level >= 7 else [])
    if cls == "rogue":
        out += (["evasion"] if level >= 7 else []) + (["slippery-mind"] if level >= 15 else [])
    if cls == "ranger" and level >= 6:
        out.append("roving")
    if cls == "paladin" and level >= 6:
        out.append("aura-of-protection")
    return out


def swings_of(cls, level):
    return 1 if level < 5 or cls not in ("barbarian", "monk", "paladin", "ranger", "fighter") else (4 if level >= 20 else 3 if level >= 11 else 2) if cls == "fighter" else 2


def person(cls, level, *words, sub=False, **more):
    if cls == "ranger" and sub and level >= 7:  # its subclass has chosen by then
        more = {"huntersPrey": "woundedTargetWeaponDamage", "defense": {"kind": "attackRollDefense", "selection": "opportunityAttackDisadvantage"}, **more}
    return Person(cls, level, [*dict.fromkeys([*passives(cls, level), *words])], **({"subclass": SUBCLASS[cls]} if sub else {}), **more)


SHOWS = {}


def shows(*ids):
    """A maker of cases for these records: it gets the record and yields (what, roster, inputs)."""
    def note(make):
        for rid in ids:
            SHOWS.setdefault(rid, []).append(make)
        return make
    return note


def level_of(r):
    return r.get("acquiredAtLevel") or 5


@shows("barbarian_unarmored_defense", "barbarian_danger_sense", "barbarian_extra_attack", "barbarian_fast_movement", "fighter_extra_attack", "fighter_two_extra_attacks", "fighter_three_extra_attacks",
       "monk_unarmored_defense", "monk_extra_attack", "monk_evasion", "paladin_extra_attack", "ranger_extra_attack", "ranger_roving", "rogue_evasion", "rogue_slippery_mind", "rogue_second_story_work",
       "barbarian_primal_champion", "monk_body_and_mind")
def numbers(r):
    cls = r["className"]
    for level in sorted({level_of(r), min(20, level_of(r) + 4)}):
        extra = {"rogue_second_story_work": ["second-story-work"]}.get(r["id"], [])
        p = person(cls, level, *extra)
        if r["id"] == "rogue_slippery_mind":
            p.saves = (*p.saves, "wis", "cha")
            p.entry["with"]["moreSaves"] = ["wis", "cha"]
        yield f"level-{level}", *battery(p, swings_of(cls, level), dex="danger-sense" in p.sheet["features"])


@shows("species_dwarf", "species_elf", "species_gnome", "species_goliath", "species_halfling", "species_human", "species_orc", "species_tiefling", "species_dragonborn")
def species(r):
    name = r["id"].removeprefix("species_")
    more = {"elf": {"lineage": "wood_elf/int"}, "gnome": {"lineage": "forest_gnome/int"}, "tiefling": {"lineage": "infernal/int"}, "goliath": {}}.get(name, {})
    words = {"dwarf": ["dwarf-dwarven-toughness"], "gnome": ["species-gnome-gnomish-cunning"], "elf": ["species-elf-elven-lineage/wood_elf.int"], "tiefling": ["species-tiefling-fiendish-legacy/infernal.int"],
             "dragonborn": ["species-dragonborn-damage-resistance/red"]}.get(name, [])
    p = person("fighter", 5, f"species-{name}", *words, species=name, speed=r["speed"]["walkFeet"], **more)
    yield "battery", *battery(p, 2, wis=name == "gnome")


@shows("dwarf_dwarven_toughness")
def toughness(r):
    for level in (1, 5):
        p = person("fighter", level, "dwarf-dwarven-toughness", species="dwarf")
        yield f"level-{level}", *battery(p, swings_of("fighter", level))


@shows("species_gnome_gnomish_cunning")
def cunning(r):
    yield "battery", *battery(person("fighter", 5, "species-gnome-gnomish-cunning", species="gnome", lineage="rock_gnome/int"), 2, wis=True)


@shows("species_dragonborn_damage_resistance")
def scales(r):
    for ancestor, kind in (("black", "acid"), ("blue", "lightning"), ("green", "poison"), ("red", "fire"), ("white", "cold")):
        spell, face = {"acid": ("acid-arrow", None), "lightning": ("lightning-bolt", 8), "poison": ("poison-spray", None), "fire": ("fireball", 8), "cold": ("cone-of-cold", 8)}[kind]
        p = person("fighter", 5, f"species-dragonborn-damage-resistance/{ancestor}", species="dragonborn", ancestry=ancestor)
        if face:
            yield ancestor, [p.entry, mage(spell)], ["end", [f"{spell} hero", dice([(8, 8 if kind == "cold" else 6)], 5), "d20 1"], "end"]


@shows("defense")
def style_defense(r):
    p = person("fighter", 1, "defense", picked=["fighter_fighting_style:defense"], ac=17)
    yield "battery", *battery(p)


@shows("feat_archery")
def archery(r):
    p = person("fighter", 5, "archery", picked=["fighter_fighting_style:feat_archery"], weapon="shortbow", ammunition="arrow", grip="two_handed")
    just = OGRE_AC - p.attack - 2
    yield "shortbow", [p.entry, ogre()], ["attack ogre:far", f"d20 {just}", "dice 3", "attack-again ogre:far", f"d20 {just - 1}", "end"]


@shows("feat_two_weapon_fighting")
def two_weapons(r):
    p = person("fighter", 5, "two-weapon-fighting", picked=["fighter_fighting_style:feat_two_weapon_fighting"], weapon="shortsword", weaponUse="dex", offHandWeapon="dagger", abilities=[14, 16, 14, 10, 10, 10])
    yield "light-attack", [p.entry, ogre()], ["attack ogre", "d20 15", "dice 3", "light-attack.modifier ogre #1", "d20 15", "dice 2", "end"]


@shows("feat_boon_of_combat_prowess")
def prowess(r):
    p = person("fighter", 20, "boon-of-combat-prowess", picked=["class_fighter:feat_boon_of_combat_prowess"], answers=["boon-of-combat-prowess"])
    yield "miss", [p.entry, ogre()], ["attack ogre", "d20 1", "boon-of-combat-prowess", "dice 3", "attack-again ogre", "d20 1", "end"]


@shows("feat_grappler")
def grappler(r):
    p = person("fighter", 5, "grappler", picked=["fighter_ability_score_improvement_l4:feat_grappler"])
    yield "holds", [p.entry, ogre()], [["grapple ogre", "d20 1"], "attack-again ogre", "d20 1 15", "dice 3", "end"]


@shows("fighter_second_wind")
def second_wind(r):
    for level in (1, 5, 10):
        p = person("fighter", level, "second-wind", hp=1)
        yield f"level-{level}", [p.entry, ogre()], [x for _ in range(5) for x in ("second-wind", "dice 1", "second-wind", "end", "end")][:-1] + ["end"]


@shows("fighter_action_surge")
def surge(r):
    p = person("fighter", 5, "action-surge")
    yield "twice", [p.entry, ogre()], ["attack ogre", "d20 2", "attack-again ogre", "d20 2", "action-surge", "attack ogre", "d20 15", "dice 2", "attack-again ogre", "d20 2", "action-surge", "end", "end", "action-surge", "end"]


@shows("fighter_improved_critical")
def crits(r):
    p = person("fighter", 5, "improved-critical", sub=True)
    yield "nineteen", [p.entry, ogre()], ["attack ogre", "d20 19", "dice 2 3", "attack-again ogre", "d20 18", "dice 2", "end"]


@shows("fighter_indomitable", "species_halfling_luck", "species_human_resourceful", "fighter_heroic_warrior")
def saved_again(r):
    word = {"fighter_indomitable": "indomitable", "species_halfling_luck": "luck", "species_human_resourceful": "resourceful", "fighter_heroic_warrior": "heroic-warrior"}[r["id"]]
    level = max(level_of(r), 9 if word == "indomitable" else 5)
    more = {"luck": {"species": "halfling"}, "resourceful": {"inspired": True}}.get(word, {})
    p = person("fighter", level, word, answers=[word], sub=word == "heroic-warrior", **more)
    bonus = level if word == "indomitable" else 0
    if word == "heroic-warrior":  # who begins the battle has no start of its first turn in Lean (F63)
        p.entry["init"] = 8
    enough = max(1, p.saves_at(17, "wis") - bonus)
    first = "d20 1" if word == "luck" else "d20 2"
    yield "save", [p.entry, ogre(), mage("hold-person")], ["end", "end", "hold-person hero", first, word, f"d20 {enough}", "end", "end", "end", "hold-person hero", first, *([word] if word in ("luck", "heroic-warrior") else []),
                                                           *([f"d20 {enough - 1}"] if word in ("luck", "heroic-warrior") else []), "end"]


@shows("monk_monks_focus")
def focus(r):
    p = person("monk", 2, "monks-focus")
    yield "defense", [p.entry, ogre()], ["monks-focus/patient-defense", "monks-focus/patient-defense", "leave-reach ogre", "end", "end", "monks-focus/patient-defense-focus", "end", "greatclub hero", "d20 15 2", "end"]
    yield "wind", [p.entry, ogre()], ["monks-focus/step-of-the-wind", "end", "end", "monks-focus/step-of-the-wind-focus", "end", "end", "monks-focus/step-of-the-wind-focus", "end", "end", "monks-focus/step-of-the-wind-focus", "end"]


@shows("monk_wholeness_of_body")
def wholeness(r):
    for level in (6, 11):
        p = person("monk", level, "wholeness-of-body", sub=True, hp=1)
        yield f"level-{level}", [p.entry, ogre()], [x for i in range(4) for x in ("wholeness-of-body", *([f"dice {1 + 7 * (i % 2) if level < 11 else 10}"] if i < 3 else []), "end", "end")]


@shows("monk_stunning_strike")
def stun(r):
    p = person("monk", 5, "stunning-strike", answers=["stunning-strike"])
    dc = 8 + p.prof + p.mod("wis")
    enough = dc - 3  # an ogre has +3
    yield "edge", [p.entry, ogre()], ["attack ogre", "d20 15", "stunning-strike", f"d20 {enough - 1}", "dice 1", "attack-again ogre", "d20 15 3", "dice 1", "end", "end", "attack ogre", "d20 15", "stunning-strike", f"d20 {enough}", "dice 1", "end", "move", "end"]


@shows("monk_deflect_attacks", "rogue_uncanny_dodge")
def lessened(r):
    word = {"monk_deflect_attacks": "deflect-attacks", "rogue_uncanny_dodge": "uncanny-dodge"}[r["id"]]
    p = person(r["className"], level_of(r), word)
    yield "hit", [p.entry, ogre()], ["end", "greatclub hero", "d20 19", word, *([["dice 1", "dice 8 8"]] if word == "deflect-attacks" else ["dice 8 7"]), "end", "end", "greatclub hero", "d20 19", "decline", "dice 1 1", "end"]


@shows("monk_self_restoration")
def restores(r):
    p = person("monk", 10, "self-restoration", answers=["self-restoration"])
    yield "charmed", [p.entry, ogre(), mage("hypnotic-pattern")], ["end", "end", ["hypnotic-pattern hero", f"d20 {p.saves_at(17, 'wis') - 1}"], "end", ["end", "self-restoration/charmed"], "end", "end"]


@shows("orc_adrenaline_rush")
def adrenaline(r):
    for level in (1, 5):
        p = person("fighter", level, "adrenaline-rush", species="orc")
        yield f"level-{level}", [p.entry, ogre()], [x for _ in range(4) for x in ("adrenaline-rush", "end", "end")]


@shows("orc_relentless_endurance")
def endures(r):
    p = person("fighter", 5, "relentless-endurance", answers=["relentless-endurance"], species="orc", hp=5)
    yield "drops", [p.entry, ogre()], ["end", "greatclub hero", "d20 15", "dice 8 8", "relentless-endurance", "end", "end", "greatclub hero", "d20 15", "dice 8 8", "end"]


@shows("species_goliath_large_form")
def large(r):
    p = person("fighter", 5, "species-goliath-large-form", species="goliath", speed=35)
    yield "grows", [p.entry, ogre()], ["species-goliath-large-form", "end", ["grapple hero", "d20 1"], "end", "species-goliath-large-form", "escape", "d20 1 15", "end", "end"]


@shows("species_dwarf_stonecunning")
def stones(r):
    p = person("fighter", 5, "species-dwarf-stonecunning", species="dwarf")
    p.entry["with"]["features"].append("dwarf-dwarven-toughness")
    yield "senses", [p.entry, ogre()], ["species-dwarf-stonecunning", "end", "end", "end"]


@shows("species_dragonborn_breath_weapon")
def breath(r):
    for level in (1, 5):
        p = person("fighter", level, "species-dragonborn-breath-weapon", species="dragonborn", ancestry="green")
        dc = 8 + p.mod("con") + p.prof
        n = 1 if level < 5 else 2
        yield f"level-{level}", [p.entry, ogre(8), monster("ogre2", "ogre", 7, team="foes")], [["attack-action", "species-dragonborn-breath-weapon/green ogre ogre2", dice([(n, 10)], 7), f"d20 {dc + 1}", f"d20 {dc}"], "end", "end", "end"]


@shows("species_elf_fey_ancestry", "species_halfling_brave")
def steadfast(r):
    word = {"species_elf_fey_ancestry": "species-elf-fey-ancestry", "species_halfling_brave": "brave"}[r["id"]]
    p = person("fighter", 5, word, species=r["id"].split("_")[1], **({"lineage": "high_elf/int"} if word == "species-elf-fey-ancestry" else {}))
    n = p.saves_at(17, "wis")
    spell = {"brave": "fear", "species-elf-fey-ancestry": "hypnotic-pattern"}[word]
    yield "save", [p.entry, ogre(), mage(spell, "hold-person")], ["end", "end", ["hold-person hero", f"d20 {n}"], "end", "end", "end", [f"{spell} hero", f"d20 2 {n}"], "end"]


@shows("species_elf_elven_lineage", "species_gnome_gnomish_lineage", "species_tiefling_fiendish_legacy")
def lineages(r):
    kind = r["id"].split("_")[1]
    aims = {"faerie_fire": [["faerie-fire ogre", "d20 1"]], "misty_step": ["misty-step"], "longstrider": ["longstrider hero"], "ray_of_sickness": [["ray-of-sickness ogre", "d20 15", "dice 1 1"]],
            "false_life": [["false-life", "dice 1 1"]], "hold_person": [["hold-person hero", "d20 20"]], "darkness": ["darkness"], "detect_magic": ["detect-magic"], "speak_with_animals": ["speak-with-animals"]}
    for o in r["mechanics"]["options"]:
        prefix = r["id"].replace("_", "-")
        p = person("fighter", 5, f"{prefix}/{o['id']}.int", species=kind, lineage=f"{o['id']}/int", speed=35 if o["id"] == "wood_elf" else 30)
        known = [s for s in grants_of(o, "grant_spell_free_casts")]
        for g in known:
            if g["spellId"] in aims:
                yield f"{o['id'].replace('_', '-')}-{g['spellId'].replace('_', '-')}", [p.entry, ogre()], [*[x if isinstance(x, str) else x for x in ([f"{prefix}.{a}" if isinstance(a, str) else [f"{prefix}.{a[0]}", *a[1:]] for a in aims[g['spellId']]])], "end", "end"]


@shows("mastery_sap", "mastery_topple", "mastery_vex", "mastery_graze", "mastery_slow", "mastery_cleave", "mastery_nick", "mastery_push")
def masteries(r):
    kind = r["id"].removeprefix("mastery_")
    weapon = {"sap": "mace", "topple": "battleaxe", "vex": "handaxe", "graze": "greatsword", "slow": "club", "cleave": "greataxe", "nick": "dagger"}.get(kind)
    if not weapon:
        return
    two = {"grip": "two_handed"} if weapon in ("greatsword", "greataxe") else {}
    word = "mastery-" + kind + ("/str" if kind == "topple" else "")
    p = person("fighter", 5, word, mastery=True, answers=[f"mastery-{kind}"], **two,
               **({"offHandWeapon": "dagger", "weapon": "shortsword", "weaponUse": "dex", "abilities": [14, 16, 14, 10, 10, 10]} if kind == "nick" else {"weapon": weapon}))
    foes = [p.entry, ogre()]
    hit = ["attack ogre", "d20 15", dice([(2 if weapon == "greatsword" else 1, 6)], 2)]
    dc = 8 + p.prof + p.mod("str")
    yield weapon, foes, {
        "sap": [*hit, "end", "greatclub hero", "d20 15 2", "end"],
        # The engine asks before the damage, Lean after it.
        "topple": [[*hit, "mastery-topple/str", f"d20 {dc - 4}"], ["attack-again ogre", "d20 2 15", "dice 2", "decline"], "end", "stand-up", "end"],
        "vex": [*hit, "attack-again ogre", "d20 2 15", "dice 2", "end"],
        "graze": ["attack ogre", "d20 2", "mastery-graze", "attack-again ogre", "d20 15", "dice 2 2", "end"],
        "slow": [*hit, "mastery-slow", "end", "move", "end"],
        "cleave": [[*hit, "mastery-cleave @ogre2:near-mastery-cleave", "d20 15", "dice 5"], "attack-again ogre", "d20 15", "dice 5", "end"],
        "nick": ["attack ogre", "d20 2", "light-attack.nick ogre #1", "d20 15", "dice 2", "light-attack.nick ogre #1", "end"]}[kind] if kind != "cleave" else [[*hit, "mastery-cleave @ogre2:near-mastery-cleave", "d20 15", "dice 5"], "attack-again ogre", "d20 15", "dice 5", "end"]


@shows("barbarian_reckless_attack", "barbarian_frenzy", "barbarian_brutal_strike")
def reckless(r):
    kind = r["id"].removeprefix("barbarian_").replace("_", "-")
    p = person("barbarian", max(level_of(r), 5), "reckless-attack", *([kind] if kind != "reckless-attack" else []), sub=kind == "frenzy", answers=[kind])
    if kind == "reckless-attack":
        yield "both", [p.entry, ogre()], [["reckless-attack", "attack-again ogre", "d20 2 15", "dice 3"], "attack-again ogre", "d20 2 15", "dice 3", "end", "greatclub hero", "d20 2 15", "dice 1 1", "end", "attack ogre", "d20 15", "dice 3", "end"]
    elif kind == "frenzy":
        # Rage has no translation, so the hand-written one stands in, with the words of a sheet without `content`.
        p.entry["with"].update(content=None, features=["rage", "extra-attack", "srd-barbarian-reckless-attack", "srd-barbarian-frenzy", "srd-barbarian-fast-movement"])
        del p.entry["with"]["content"]
        yield "rage", [p.entry, ogre()], ["rage", ["srd-barbarian-reckless-attack", "attack-again ogre", "d20 2 15", "srd-barbarian-frenzy", "dice 3 1 1"], ["attack-again ogre", "d20 2 15", "dice 3"], "end", "end"]
    else:
        for how in ("forceful", "hamstring"):
            p.entry = {**p.entry, "with": {**p.entry["with"], "leaves": ["barbarian-brutal-strike/forceful"] if how == "hamstring" else []}}
            yield how, [p.entry, ogre()], [["reckless-attack", "attack-again ogre @hero:forgoes", "d20 15", f"brutal-strike/{how}", "dice 3 7"], "end", "move", "end"]


@shows("barbarian_retaliation")
def retaliates(r):
    p = person("barbarian", 10, "retaliation", sub=True, answers=["retaliation"])
    yield "hit", [p.entry, ogre()], ["end", ["greatclub hero", "d20 15", "dice 1 1", "retaliation", "d20 15", "dice 3"], "end", "end", ["greatclub hero", "d20 15", "dice 1 1", "decline"], "end"]


@shows("bard_bardic_inspiration", "bard_font_of_inspiration")
def inspires(r):
    for level in (1, 5, 10):
        font = r["id"].endswith("font_of_inspiration")
        if font and level < 5:
            continue
        p = person("bard", level, "bardic-inspiration", *(["font-of-inspiration"] if font else []))
        friend = friend_of(answers=["bardic-inspiration"])
        die = {1: 6, 5: 8, 10: 10}[level]
        again = [x for _ in range(3) for x in ("bardic-inspiration ally", "end", "end", "end")] if not font else []
        ally = friend_of("ally", 19)
        if font:
            yield f"level-{level}", [p.entry, friend, ally, ogre()], [x for who in ("friend", "ally") for x in (f"bardic-inspiration {who}", "end", "end", "end", "end")] + ["bardic-inspiration hero", "font-of-inspiration/slot-1", "end", "end", "end", "end", "bardic-inspiration friend", "end"]
        else:
            yield f"level-{level}", [p.entry, friend, mage("hold-person")], ["bardic-inspiration friend", "end", "end", "hold-person friend", f"d20 {17 - 0 - die}", "bardic-inspiration.save", f"dice {die}", "end", "end"]


@shows("bard_cutting_words")
def cuts(r):
    for level in (3, 5):
        p = person("bard", level, "bardic-inspiration", "cutting-words", sub=True)
        yield f"level-{level}", [p.entry, ogre()], ["end", "greatclub hero", "d20 8", "cutting-words", "dice 6", "end", "end", "greatclub hero", "d20 15", "decline", "dice 1 1", "end"]


@shows("cleric_blessed_strikes", "druid_elemental_fury")
def strikes_more(r):
    cls = r["className"]
    word, kind, other = ("blessed-strikes", "divine-strike", "radiant") if cls == "cleric" else ("elemental-fury", "primal-strike", "fire")
    for level in (7, 15 if cls == "druid" else 14):
        n = 1 if level == 7 else 2
        p = person(cls, level, f"{word}/{kind}", picked=[f"{r['id']}/{kind.replace('-', '_')}"], answers=[word], leaves=["cleric-blessed-strikes/necrotic"] if cls == "cleric" else [f"druid-elemental-fury/{x}" for x in ("cold", "lightning", "thunder")])
        yield f"{kind}-{level}", [p.entry, ogre()], [["attack ogre", "d20 15", f"{word}/{other}", "dice " + " ".join(["2"] + ["7"] * n)], "end", "end", ["attack ogre", "d20 15", "decline", "dice 2"], "end"]
        cantrip = {"cleric": "sacred-flame", "druid": "poison-spray"}[cls]
        p = person(cls, level, f"{word}/potent-spellcasting", picked=[f"{r['id']}/potent_spellcasting"], cantrips=[cantrip])
        dice_of = " ".join(["1"] * (2 if level < 11 else 3))
        yield f"potent-{level}", [p.entry, ogre()], [[f"{cantrip} ogre", "d20 1" if cls == "cleric" else "d20 15", f"dice {dice_of}"], "end", "end"]


@shows("cleric_disciple_of_life", "cleric_blessed_healer")
def heals_more(r):
    healer = r["id"].endswith("healer")
    p = person("cleric", max(3, level_of(r)), "disciple-of-life", *(["blessed-healer"] if healer else []), sub=True, spells=["cure-wounds"], hp=5)
    friend = friend_of(hp=5)
    yield "slots", [p.entry, friend, ogre()], [["cure-wounds friend", "dice 1 1", *(["blessed-healer/1"] if healer else [])], "end", "end", "end", ["cure-wounds/2 friend", "dice 1 1 1 1", *(["blessed-healer/2"] if healer else [])], "end", "end", "end",
                                               ["cure-wounds hero", "dice 1 1"], "end"]


@shows("cleric_turn_undead", "paladin_abjure_foes")
def turned(r):
    cls, word = r["className"], r["id"].split("_", 1)[1].replace("_", "-")
    p = person(cls, max(level_of(r), 2), word)
    dc = 8 + p.prof + (p.mod("wis") if cls == "cleric" else p.mod("cha"))
    foes = [monster("a", "zombie" if cls == "cleric" else "ogre", 9, team="foes"), monster("b", "zombie" if cls == "cleric" else "ogre", 7, team="foes")]
    bonus = -2
    yield "edge", [p.entry, *foes], [[f"{word} a b", f"d20 {dc - bonus - 1}", f"d20 {dc - bonus}"], ["end", "srd-paladin-abjure-foes/move"], "move", "end", "end"] if word == "abjure-foes" else [[f"{word} a b", f"d20 {dc - bonus - 1}", f"d20 {dc - bonus}"], "end"]


@shows("cleric_preserve_life")
def preserves(r):
    p = person("cleric", 3, "preserve-life", sub=True, hp=10)
    friend = friend_of(hp=5)
    yield "shares", [p.entry, friend, ogre()], [["preserve-life friend:share-9 hero:share-2"], "end", "end"]


@shows("druid_lands_aid")
def aid(r):
    for level in (3, 10):
        n = 2 if level < 10 else 3
        p = person("druid", level, "lands-aid", sub=True, land={"land": "temperate"}, hp=5)
        dc = 8 + p.prof + 3 - 3
        foes = [ogre(), monster("ogre2", "ogre", 7, team="foes")]
        blow = [dice([(n, 6)], 5), f"d20 {dc - 1}", f"d20 {dc}", dice([(n, 6)], 4)]
        yield f"level-{level}", [p.entry, friend_of(hp=5), *foes], [["lands-aid ogre ogre2 @friend:healed-by-srd-druid-lands-aid", *blow], "end", "end", "end", "end"]
        if level == 3:
            yield "itself", [p.entry, *foes], [["lands-aid ogre ogre2 @hero:healed-by-srd-druid-lands-aid", *blow], "end", "end", "end"]


@shows("druid_natural_recovery")
def recovers(r):
    for land, spell, answers in (("arid", "burning-hands ogre", ["dice 1 1 1", "d20 1"]), ("arid", "fireball ogre", ["dice " + " ".join("1" * 8), "d20 1"]), ("polar", "hold-person hero", ["d20 20"]), ("polar", "fog-cloud", []),
                                 ("temperate", "misty-step", []), ("temperate", "lightning-bolt ogre", ["dice " + " ".join("1" * 8), "d20 1"]), ("tropical", "ray-of-sickness ogre", ["d20 15", "dice 1 1"]), ("tropical", "stinking-cloud", [])):
        p = person("druid", 6, f"druid-natural-recovery/{land}", sub=True, land={"land": land})
        yield f"{land}-{spell.split()[0]}", [p.entry, ogre()], [[f"druid-natural-recovery.{spell}", *answers], "end", "end", f"druid-natural-recovery.{spell}", "end"]


@shows("druid_wild_resurgence")
def resurges(r):
    p = person("druid", 5, "wild-resurgence")
    yield "slot", [p.entry, ogre()], ["wild-resurgence/create-1", "wild-resurgence/create-1", "wild-resurgence/slot-1", "end", "end"]


@shows("feat_magic_initiate_cleric", "feat_magic_initiate_druid", "feat_magic_initiate_wizard")
def initiates(r):
    kind = r["id"].rsplit("_", 1)[1]
    spells_of = {"cleric": [("bless hero", []), ("cure-wounds hero", ["dice 1 1"]), ("guiding-bolt ogre", ["d20 15", "dice 1 1 1 1"]), ("bane ogre", ["d20 1"]), ("shield-of-faith hero", []), ("healing-word hero", ["dice 1 1"])],
                 "druid": [("cure-wounds hero", ["dice 1 1"]), ("entangle ogre", ["d20 1"]), ("faerie-fire ogre", ["d20 1"]), ("longstrider hero", []), ("healing-word hero", ["dice 1 1"]), ("thunderwave ogre", ["d20 1", "dice 1 1"])],
                 "wizard": [("burning-hands ogre", ["dice 1 1 1", "d20 1"]), ("mage-armor hero", []), ("magic-missile ogre ogre ogre", ["dice 1", "dice 1", "dice 1"]), ("ray-of-sickness ogre", ["d20 15", "dice 1 1"]), ("longstrider hero", []), ("false-life", ["dice 1 1"])]}[kind]
    cantrips = {"cleric": ["sacred-flame", "light"], "druid": ["poison-spray", "produce-flame"], "wizard": ["fire-bolt", "light"]}[kind]
    for spell, answers in spells_of:
        name = spell.split()[0]
        bare = {"armor": None, "ac": 12} if name == "mage-armor" else {}  # over an armor the engine refuses it, as every spell that cannot do anything (F40)
        p = person("fighter", 5, f"feat-magic-initiate-{kind}/{name}.int", hp=20, **bare, **({"background": {"cleric": "acolyte", "wizard": "sage"}[kind]} if kind != "druid" else {"picked": ["species_human_versatile:feat_magic_initiate_druid"]}), magicInitiate={"list": kind, "ability": "int", "cantrips": cantrips, "spell": name})
        yield name, [p.entry, ogre()], [[f"feat-magic-initiate-{kind}.{spell}", *answers], "end", "end", f"feat-magic-initiate-{kind}.{spell}", "end"]


@shows("fighter_tactical_mind", "fighter_remarkable_athlete", "rogue_reliable_talent", "species_goliath_powerful_build")
def escapes(r):
    word = {"species_goliath_powerful_build": "species-goliath-powerful-build"}.get(r["id"], r["id"].split("_", 1)[1].replace("_", "-"))
    cls = r.get("className", "fighter")
    more = {"remarkable-athlete": {"sub": True}, "species-goliath-powerful-build": {"species": "goliath", "speed": 35}, "reliable-talent": {"skills": ["acrobatics"]}}.get(word, {})
    p = person(cls, max(level_of(r), 5), word, *(["second-wind"] if word == "tactical-mind" else []), answers=[word], **more)
    adv = word in ("remarkable-athlete", "species-goliath-powerful-build")
    roll = lambda n: f"d20 1 {n}" if adv else f"d20 {n}"
    yield "grapple", [p.entry, ogre()], ["end", ["grapple hero", "d20 1"], "end", ["escape", roll(20)], "end", "end"] if word != "tactical-mind" else ["end", ["grapple hero", "d20 1"], "end", ["escape", "d20 8", "tactical-mind", "dice 10"], "end", "end"]


@shows("fighter_tactical_master")
def masters(r):
    for new in ("slow",):
        p = person("fighter", 9, "tactical-master", "mastery-sap", "mastery-slow", mastery=True, tacticalMaster=new, weapon="longsword", answers=["mastery-slow"], leaves=["fighter-tactical-master/sap-push"])
        if new == "slow":
            yield new, [p.entry, ogre()], [["attack ogre", "d20 15", "fighter-tactical-master/sap-slow", "dice 2", "mastery-slow"], "end", "move", "end"]


@shows("paladin_aura_of_protection")
def protected(r):
    for cha in (12, 18):
        p = person("paladin", 6, "aura-of-protection", abilities=[10, 14, 14, 16, 16, cha])
        friend = friend_of()
        n = 17 - (cha - 10) // 2 - 1
        yield f"charisma-{cha}", [p.entry, friend, mage("fireball")], ["end", "end", ["fireball hero friend @friend:in-srd-paladin-aura-of-protection", dice([(8, 6)], 1), f"d20 {p.saves_at(17, 'dex')}", f"d20 {n}"], "end", "end",
                                                                     ["fireball hero friend @friend:in-srd-paladin-aura-of-protection", dice([(8, 6)], 1), f"d20 {p.saves_at(17, 'dex') - 1}", f"d20 {n - 1}"], "end"]


@shows("paladin_lay_on_hands")
def hands(r):
    p = person("paladin", 5, "lay-on-hands", hp=5)
    yield "pool", [p.entry, ogre()], ["lay-on-hands/5 hero", "end", "end"]


@shows("paladin_sacred_weapon")
def sacred(r):
    p = person("paladin", 3, "sacred-weapon", sub=True)
    just = OGRE_AC - p.attack - 3
    yield "charisma", [p.entry, ogre()], [["sacred-weapon", "attack-again ogre", f"d20 {max(2, just)}", "sacred-weapon.radiant", "dice 2"], "end", "end", "end"]


@shows("ranger_defensive_tactics")
def tactics(r):
    for name, choice in (("escape-the-horde", "opportunityAttackDisadvantage"), ("multiattack-defense", "repeatAttackerAfterHitDisadvantage")):
        p = person("ranger", 7, f"defensive-tactics/{name}", sub=True, huntersPrey="woundedTargetWeaponDamage", defense={"kind": "attackRollDefense", "selection": choice})
        yield name, [p.entry, monster("bear", "brown-bear", 9, team="foes")], (["leave-reach bear", "opportunity-attack", "d20 19 2", "end", "end"] if name == "escape-the-horde" else
                                                                    ["end", "multiattack", "bite-again hero", "d20 15", "dice 1", "claw-again hero", "d20 15 2", "end"])


@shows("ranger_favored_enemy")
def favored(r):
    for level, n in ((1, 2), (5, 3), (9, 4)):
        p = person("ranger", level, "favored-enemy")
        yield f"level-{level}", [p.entry, ogre()], ["favored-enemy.hunters-mark ogre", ["attack ogre", "d20 15", "dice 2 5"], "end", "end", *[x for _ in range(n) for x in ("favored-enemy.hunters-mark ogre", "end", "end")]]


@shows("ranger_hunters_prey")
def prey(r):
    p = person("ranger", 3, "hunters-prey/colossus-slayer", sub=True, huntersPrey="woundedTargetWeaponDamage")
    yield "colossus", [p.entry, ogre(hp=60)], ["attack ogre", "d20 15", "hunters-prey", "dice 1 5", "end", "end", "attack ogre", "d20 15", "decline", "dice 1", "end"]
    p = person("ranger", 3, "hunters-prey/horde-breaker", sub=True, huntersPrey="nearbyDifferentTargetSameWeaponAttack")
    yield "horde", [p.entry, ogre(), monster("ogre2", "ogre", 7, team="foes")], [["attack ogre", "d20 15", "dice 2", "hunters-prey.horde @ogre2:near-horde-breaker", "d20 15", "dice 2"], "end", "end", "end"]


@shows("ranger_tireless", "sorcerer_innate_sorcery", "rogue_steady_aim")
def by_itself(r):
    word = r["id"].split("_", 1)[1].replace("_", "-")
    p = person(r["className"], max(level_of(r), 3), word, **({"spells": ["burning-hands"], "cantrips": ["fire-bolt"]} if word == "innate-sorcery" else {}))
    yield "uses", [p.entry, ogre()], {"tireless": ["tireless", "dice 1", "end", "end", "tireless", "dice 8", "end", "end", "tireless", "dice 1", "end", "end", "tireless", "end"],
                                      "innate-sorcery": ["innate-sorcery", ["burning-hands ogre", "dice 1 1 1", f"d20 {8 + p.prof + 3 + 1 + 1 - 1}"], "end", "end", ["fire-bolt ogre", "d20 2 15", dice([(1 if p.level < 5 else 2, 10)], 1)], "end"],
                                      "steady-aim": [["steady-aim", "attack ogre", "d20 2 15", "dice 3"], "end", "end"]}[word]


@shows("rogue_cunning_action")
def nimble(r):
    p = person("rogue", 2, "cunning-action")
    yield "both", [p.entry, ogre()], ["cunning-action.disengage", "leave-reach ogre", "end", "end", "cunning-action.dash", "cunning-action.dash", "end", "end"]


@shows("rogue_sneak_attack", "rogue_cunning_strike")
def sneaks(r):
    if r["id"] == "rogue_cunning_strike":
        for how, more in (("poison", ["d20 1"]), ("trip", ["d20 1"])):
            # Lean asks about one after the other.
            p = person("rogue", 5, "sneak-attack", "cunning-strike", "steady-aim", leaves=["rogue-cunning-strike/poison"] if how == "trip" else [])
            yield how, [p.entry, ogre()], [["steady-aim", "attack ogre", "d20 2 15", f"cunning-strike/{how}", "dice 1 2 3", *more], "end"]
        return
    for level in (1, 3, 5, 7, 9):
        p = person("rogue", level, "sneak-attack", "steady-aim") if level >= 3 else person("rogue", level, "sneak-attack")
        if level >= 3:
            yield f"level-{level}", [p.entry, ogre()], [["steady-aim", "attack ogre", "d20 2 15", "sneak-attack", dice([(1 + (level + 1) // 2, 6)], 2)], "end", "end"]


@shows("sorcerer_draconic_resilience")
def scaled(r):
    for level in (3, 9):
        p = person("sorcerer", level, "draconic-resilience", sub=True, ac=15)
        yield f"level-{level}", *battery(p)


@shows("sorcerer_elemental_affinity")
def affinity(r):
    for kind, spell in (("fire", "fireball"), ("cold", "cone-of-cold"), ("lightning", "lightning-bolt")):
        p = person("sorcerer", 9, "draconic-resilience", f"elemental-affinity/{kind}", sub=True, ac=15, spells=[spell], picked=[f"sorcerer_elemental_affinity/{kind}"], answers=["spell-damage"])
        n = 8
        yield kind, [p.entry, ogre(), mage(spell)], [[f"{spell} ogre", dice([(n, 6)], 1), "d20 1"], "end", "end", [f"{spell} hero", dice([(n, 6)], 3), "d20 1"], "end"]


@shows("sorcerer_font_of_magic")
def font(r):
    p = person("sorcerer", 5, "font-of-magic")
    yield "exchange", [p.entry, ogre()], ["font-of-magic/create-1", "font-of-magic/slot-2", "end", "end", "font-of-magic/create-3", "end", "end"]


@shows("warlock_dark_ones_blessing")
def blessing(r):
    for level in (3, 9):
        p = person("warlock", level, "dark-ones-blessing", sub=True)
        yield f"level-{level}", [p.entry, ogre(hp=1), monster("ogre2", "ogre", 7, team="foes")], [["attack ogre", "d20 15", "dice 1"], "end", "end"]


@shows("warlock_dark_ones_own_luck")
def lucky(r):
    p = person("warlock", 6, "dark-ones-own-luck", sub=True, answers=["dark-ones-own-luck"])
    n = p.saves_at(17, "wis") - 10
    yield "save", [p.entry, ogre(), mage("hold-person")], ["end", "end", "hold-person hero", f"d20 {n}", "dark-ones-own-luck", "dice 10", "end", "end", "end", "hold-person hero", f"d20 {n}", "dark-ones-own-luck", "dice 9", "end"]


@shows("warlock_fiendish_resilience")
def resilient(r):
    for kind, spell in (("fire", "fireball"), ("cold", "cone-of-cold"), ("lightning", "lightning-bolt")):
        p = person("warlock", 10, f"fiendish-resilience/{kind}", sub=True, resilience=kind)
        yield kind, [p.entry, ogre(), mage(spell)], ["end", "end", [f"{spell} hero", dice([(8, 6)], 3), "d20 1"], "end"]


@shows("wizard_empowered_evocation", "wizard_potent_cantrip")
def evokes(r):
    p = person("wizard", 10, r["id"].split("_", 1)[1].replace("_", "-"), sub=True, spells=["fireball"], cantrips=["fire-bolt", "acid-splash"], answers=["spell-damage"] if r["id"].endswith("evocation") else [])
    if r["id"].endswith("evocation"):
        yield "fireball", [p.entry, ogre()], [["fireball ogre", dice([(8, 6)], 1), "d20 1"], "end", "end", ["fire-bolt ogre", "d20 15", "dice 1 1"], "end"]
    else:
        yield "misses", [p.entry, ogre()], [["fire-bolt ogre", "d20 1", "dice 7 8"], "end", "end", ["acid-splash ogre", "dice 5 6", "d20 20"], "end"]


@shows("species_dragonborn_draconic_flight")
def flies(r):
    p = person("fighter", 5, "species-dragonborn-draconic-flight", species="dragonborn")
    yield "wings", [p.entry, ogre()], ["species-dragonborn-draconic-flight", "move by-fly", "end", "end", "move by-fly", "end"]


@shows("dwarf_dwarven_resilience")
def sturdy(r):
    p = person("fighter", 5, "dwarf-dwarven-resilience", "dwarf-dwarven-toughness", species="dwarf")
    n = p.saves_at(17, "con")
    yield "poison", [p.entry, ogre(), mage("stinking-cloud")], ["end", "end", "stinking-cloud", "end", f"end @hero:in-srd-stinking-cloud.int", f"d20 1 {n}", "end"]


def features(recs, status):
    for rid, r in recs.items():
        if not usable(status, rid):
            continue
        for make in SHOWS.get(rid, []):
            for what, roster, inputs in make(r):
                if any("@ogre2" in str(i) for i in inputs) and all(c["id"] != "ogre2" for c in roster):
                    roster = [*roster, monster("ogre2", "ogre", 7, team="foes")]
                yield f"{rid.replace('_', '-')}--{what}", roster, [i for i in inputs if i]


def collect(node, out):
    """The amounts of the damage nodes, in the order of `packets`."""
    if isinstance(node, dict):
        if node.get("kind") == "damage":
            out.extend([] if "timing" in node else [node["amount"]])
        else:
            for k in ("onHit", "onFail", "effects"):
                if k in node:
                    collect(node[k], out)
    elif isinstance(node, list):
        for x in node:
            collect(x, out)


def units():
    """What production says about each record: `unsupported-profile` and why, or `not-in-unit-catalog`."""
    with open(os.path.join(REPO, "plans", "unit-profile-coverage", "unit-matrix.json"), encoding="utf8") as f:
        return {u["unitId"]: u for u in json.load(f)["units"]}


def judge(name, verdict, text, ran, matrix, status):
    """`ok`, or a difference with its finding, or a skip with one of `REASONS`."""
    first = (ran["log"][1:2] or [{}])[0]
    raw, error = first.get("raw", ""), ran.get("error", "")
    spell = re.sub(r"^spell-|-slot9$|^.*--casts-", "", name).replace("-", "_") if name.startswith("spell-") or "--casts-" in name else None
    if spell in NOT_PLACED and verdict != "ok":
        return "SKIP", "area-not-placed: " + spell
    unit = matrix.get(spell or name.split("--")[0].replace("-", "_"), {})
    if "the engine's catalog has no" in error:
        return "SKIP", "not-in-catalog: " + error.split("has no ")[1]
    if "Unknown" in error and "Unit" in error or unit.get("catalogAdmission", {}).get("status") == "not-in-unit-catalog":
        return "SKIP", "not-in-catalog: " + (re.search(r"Unknown[^,}]*", error) or [unit.get("unitId")])[0]
    if "characterSpellProcedureInvalid" in error and (unit.get("claim") or {}).get("tag") == "unsupported-profile":
        return "SKIP", "outside-battle: " + unit["claim"]["battleReadinessClosure"]["kind"]
    if "ProjectionFailure" in error:
        return "SKIP", "creature-refused: " + re.search(r'"reason":"(\w+)"', error)[1]
    if "Lean unsupported: the translator has no" in text:
        return "SKIP", "no-translation: " + text.split("has no ")[1]
    # The Warlock of the sheets has slots of level 5 only, and Hex has a word for level 1 only. `ask-hex` casts that.
    if "Lean has no word" in text and any(c.startswith("a slot of level 2 or higher") for c in status.get(spell, {}).get("cut", [])):
        return "SKIP", "no-translation: listed as left out: a slot of level 2 or higher"
    if raw.startswith("engine: "):
        why = raw.removeprefix("engine: ")
        return "SKIP", ("no-owner-for-action: " if ":" in why else "outside-battle: ") + why
    if raw.startswith("adapter: never offered"):
        claim = unit.get("claim") or {}
        closed = claim.get("battleReadinessClosure", {}).get("kind")
        return "SKIP", f"outside-battle: {closed or claim['tag']}" if closed or claim.get("tag") == "unsupported-profile" else "supported-not-offered: " + first["input"]
    # Two refusals agree about nothing.
    if error or verdict == "SKIP" or verdict == "ok" and first.get("result") == "rejected":
        return "SKIP", "harness: " + (error or raw or text)[:200]
    if verdict == "ok":
        return "ok", ""
    return "DIFF", "[" + next((f for n, t, f in EXPLAINED if n.search(name) and t.search(text)), "news") + "] " + text[:300]


def reaction_ids(path):
    """The questions of Lean by their words, so that a case can leave one aside (`leaves` on its hero)."""
    with open(path, encoding="utf8") as f:
        return re.findall(r'\("srd-([^"]+)", \.reaction ⟨(\d+)⟩\)', f.read())


def answer(ask):
    """A line that answers a question, by its kind, its dice and its mode as both logs have them (`ask`): the lowest dice, and no optional use. A save fails, so that what it
    brings can be seen for one more turn."""
    if ask["kind"] == "reaction":
        return "decline"
    low = int(ask.get("extra", [0, 0])[0])
    if "dice" in ask:
        return "dice " + " ".join(["1"] * (int(ask["dice"].split("d")[0]) + low))
    return "d20 2" + (" 3" if ask.get("mode", "normal") != "normal" else "") + (f" {low:+d}" if low else "")


def play(names):
    """Runs these cases in both engines: a line for each, and the log of the TypeScript side."""
    run = subprocess.run(["./oracle/run.sh", *names], cwd=ROOT, env=dict(os.environ, ORACLE_CASES=os.path.relpath(CASES, ROOT)), capture_output=True, text=True)
    # `run.sh` takes the beginnings of names, so it may play a case twice.
    lines = list({l.split()[1]: l for l in run.stdout.splitlines() if l[:4] in ("ok  ", "DIFF", "SKIP")}.values())
    if not lines:
        print(run.stdout[-6000:], run.stderr[-3000:])
        return [], {}
    with open(os.path.join(ROOT, "oracle", ".logs", "ts.ndjson"), encoding="utf8") as f:
        return lines, {d["case"]: d for d in map(json.loads, f)}


def every(recs, status, sheets):
    """All cases, as (name, roster, inputs). `oracle/fuzz/pool.py` takes its creatures from them."""
    targets = Targets(recs, status)
    for cases in (monsters(recs, status, targets), spells(recs, status, targets, sheets), monster_spells(recs, status, targets), saves(recs, status),
                  equipment(recs, status, targets), items(recs, status, targets, sheets), features(recs, status)):
        yield from cases


def main(argv):
    subprocess.run([sys.executable, os.path.join(HERE, "port.py"), "--generate"], check=True)
    recs, status, sheets, unasked = records(), *map(generated, ("status", "sheets", "unasked"))
    os.makedirs(CASES, exist_ok=True)
    for old in os.listdir(CASES):
        os.remove(os.path.join(CASES, old))
    names = []
    # Rules that are only text for the other engine: Lean declines them, so that the rest of the battle can be compared.
    unasked = list(unasked.values())
    left = {word: int(n) for f in os.listdir(os.path.join(ROOT, "Dnd", "Content")) if f.endswith(".lean") for word, n in reaction_ids(os.path.join(ROOT, "Dnd", "Content", f))}
    for name, roster, inputs in every(recs, status, sheets):
        if argv and not any(name.startswith(a) for a in argv):
            continue
        names.append(name)
        with open(os.path.join(CASES, name + ".json"), "w", encoding="utf8") as f:
            leaves = [left[w] for c in roster for w in c.get("with", {}).pop("leaves", [])]
            json.dump({"about": "generated", "leanDeclines": unasked + leaves, "roster": roster, "inputs": inputs}, f, indent=1)
    lines, ran = play(names if argv else ["--all"])
    if not lines:
        return 1
    # What a case leaves open is answered here, by the question itself, until a command is awaited: a save that comes back at the end of each turn, dice that are due later.
    for _ in range(4):
        open_ = {l.split()[1]: ran[l.split()[1]]["log"][-1]["state"]["ask"] for l in lines if "TS [the case ends at a question]" in l}
        if not open_:
            break
        for name, ask in open_.items():
            path = os.path.join(CASES, name + ".json")
            with open(path, encoding="utf8") as f:
                case = json.load(f)
            case["inputs"].append(answer(ask))
            with open(path, "w", encoding="utf8") as f:
                json.dump(case, f, indent=1)
        more, again = play(list(open_))
        lines = [l for l in lines if l.split()[1] not in open_] + [l for l in more if l.split()[1] in open_]
        ran.update((n, d) for n, d in again.items() if n in open_)
    rows, matrix = [], units()
    for l in sorted(lines, key=lambda l: l.split()[1]):
        verdict, name, text = l.split(None, 2)
        rows.append(f"{name}\t" + "\t".join(judge(name, verdict, text.split(" ms", 2)[-1].strip(), ran[name], matrix, status)))
    count = {k: sum(f"\t{k}\t" in r for r in rows) for k in ("ok", "DIFF", "SKIP")}
    news = [r for r in rows if "\tDIFF\t[news]" in r or "\tSKIP\tharness:" in r]
    for code in REASONS:
        if n := sum(f"\tSKIP\t{code}:" in r for r in rows):
            print(f"{n:5} {code}")
    print(count, f"{len(news)} not explained", *news if argv else [], sep="\n" if argv else " ")
    if argv:
        return 0
    with open(os.path.join(ROOT, "oracle", "bulk.tsv"), "w", encoding="utf8") as f:
        f.write(f"case\tresult\tdisagreement or reason, 5e-quint {commit()}\n" + "\n".join(rows) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
