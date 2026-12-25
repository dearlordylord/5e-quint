#!/usr/bin/env python3
"""What random battles are made of: `pool.py <file>` writes the creatures, with the commands that each of them knows, as JSON.

Everything comes from cases in which both engines agree on one rule alone: the `ok` rows of `oracle/bulk.tsv`, made again by `tools/port/bulk.py`, and
the cases of `oracle/cases/` without a `known` mark. So a disagreement in a battle is one of combination. The names of a case are replaced by what
the creature is to the actor: `{self}`, `{foe}`, `{foe2}`, `{ally}`."""
import copy
import glob
import json
import os
import random
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools", "port"))
import bulk  # noqa: E402
from content import records  # noqa: E402

LEVELS = (1, 3, 5, 6, 7, 9, 11, 15, 17)
PEOPLE_PER_LEVEL = 4
ANSWER = re.compile(r"^(d20|dice|decline)\b")
SELF_CHOSEN = {"magicInitiate", "picked", "background"}  # what a feat brings: one of them on a character


def commands(roster, inputs):
    """(creature, line) for each line of the case that is no roll, by whose turn it is. Nobody is taken out of the order, so a line may land at the wrong
    creature: the engine will not offer it there."""
    order = [e["id"] for e in sorted(roster, key=lambda e: -e["init"])]
    turn = 0
    for block in inputs:
        for line in [block] if isinstance(block, str) else block:
            if line.split()[0] == "end":
                turn += 1
            elif not ANSWER.match(line):
                yield order[turn % len(order)], line


def abstract(line, me, teams):
    """The line with roles for the names."""
    foes, allies = [], []
    def role(m):
        name = m[1]
        if name not in teams:
            return m[0]
        if name == me:
            return "{self}"
        of = foes if teams[name] != teams[me] else allies
        if name not in of:
            of.append(name)
        n = of.index(name)
        return ("{foe" if of is foes else "{ally") + (str(n + 1) if n else "") + "}"
    word, *rest = line.split(" ", 1)
    return " ".join([word, *(re.sub(r"(?<![\w.-])([a-z][\w-]*)", role, r) for r in rest)])


def afar(line, recs):
    """A ranged spell attack is made from 30 feet in the engine (`spellTarget` of the adapter), so Lean has to know."""
    spell = recs.get(line.split(" ")[0].split("/")[0].split(".")[-1].split(":")[-1].replace("-", "_"))
    return re.sub(r"(?<!@)(\{\w+\})(?!:)", r"\1:far", line) if spell and '"attackKind": "ranged_spell' in json.dumps(spell) else line


def teams_of(roster, sheets):
    """A case may leave the team out where nothing asks for it: monsters are foes of characters."""
    return {e["id"]: e.get("team") or ("foes" if "monster" in sheets[e["sheet"]] else "party") for e in roster}


def main(out):
    recs, status, sheets = records(), bulk.generated("status"), bulk.generated("sheets")
    with open(os.path.join(ROOT, "oracle", "sheets.json"), encoding="utf8") as f:
        sheets |= json.load(f)
    with open(os.path.join(ROOT, "oracle", "bulk.tsv"), encoding="utf8") as f:
        agrees = {row.split("\t")[0] for row in f if row.split("\t")[1] == "ok"}

    kits = []  # what `bulk.person` was asked for, by the entry of the roster that came of it
    ask = bulk.person

    def person(cls, level, *words, sub=False, **more):
        p = ask(cls, level, *words, sub=sub, **copy.deepcopy(more))
        kits.append({"entry": p.entry, "cls": cls, "words": list(words), "sub": sub, "more": more})
        p.entry["kit"] = len(kits) - 1
        return p
    bulk.person = person

    monsters, features, items, spells, dressed = {}, {}, {}, {}, []
    for name, roster, inputs in bulk.every(recs, status, sheets):
        if name not in agrees:
            continue
        teams, said = teams_of(roster, sheets), {}
        for who, line in commands(roster, inputs):
            said.setdefault(who, set()).add(abstract(line, who, teams))
        hero = roster[0]
        lines = said.get(hero["id"], set())
        if hero["sheet"].startswith("srd-"):
            if hero["id"] in ("monster", "caster"):
                m = monsters.setdefault(hero["sheet"], {"entry": {"sheet": hero["sheet"], **({"with": hero["with"]} if "with" in hero else {})}, "words": set()})
                m["words"] |= lines
        elif "kit" in hero:
            kit = kits[hero["kit"]]
            level = hero["with"]["level"]
            if "content" not in hero["with"] or name.startswith(("fighter-tactical-master", "ranger-hunters-prey--horde", "paladin-abjure-foes", "mastery-nick")):  # with hand-written rules, and choices that the engines ask for at different times
                continue
            level = min(level, recs.get(name.split("--")[0].replace("-", "_"), {}).get("acquiredAtLevel") or level)
            key = json.dumps([name.split("--")[0], kit["words"], kit["more"]], sort_keys=True)
            f = features.setdefault(key, {"of": name.split("--")[0], "level": level, **{k: kit[k] for k in ("cls", "words", "sub", "more")}, "leaves": hero["with"].get("leaves", []), "lines": set()})
            f["level"], f["lines"] = min(level, f["level"]), f["lines"] | lines
        elif hero["id"] == "holder":
            word = hero["with"]["items"][0]
            if word in ("potion-of-flying", "potion-of-diminution"):  # the fall, and a d4 that Lean rolls before the damage
                continue
            i = items.setdefault(word, {"word": word, "with": hero["with"], "sheet": hero["sheet"], "words": set()})
            i["words"] |= lines
        elif name.startswith("spell-") and not name.endswith("-slot9"):
            word = name.removeprefix("spell-")
            if word == "fly":  # its end wants a fact about the fall that the adapter does not have
                continue
            spells[word] = sorted(line.replace("{self}", "{ally}") for line in lines)
        elif name.startswith(("weapon-", "armor-")):
            dressed.append({"entry": {"sheet": hero["sheet"], "with": hero["with"]}, "words": sorted(lines), "tags": [name]})

    old = {}
    for path in sorted(glob.glob(os.path.join(ROOT, "oracle", "cases", "*.json"))):
        with open(path, encoding="utf8") as f:
            case = json.load(f)
        if "known" in case:
            continue
        teams = teams_of(case["roster"], sheets)
        for e in case["roster"]:
            # Only whole sheets: a case that changes one often leaves out what its own steps do not need.
            if "with" in e or "content" in sheets[e["sheet"]] or "monster" in sheets[e["sheet"]] and e["sheet"] not in ("goblin", "skeleton"):
                continue
            entry = {"sheet": e["sheet"]}
            o = old.setdefault(json.dumps(entry, sort_keys=True), {"entry": entry, "words": set(), "tags": ["hand-written"], "hostile": "monster" in sheets[e["sheet"]]})
            for who, line in commands(case["roster"], case["inputs"]):
                if who == e["id"]:
                    o["words"].add(abstract(line, who, teams))

    rng = random.Random(1)
    people = [*people_of(rng, sheets, list(features.values()), list(items.values()), spells, recs), *dressed]
    listed = lambda xs: [{**x, "words": sorted(x["words"])} for x in xs]
    left = {word: int(n) for f in sorted(os.listdir(os.path.join(ROOT, "Dnd", "Content"))) if f.endswith(".lean") for word, n in bulk.reaction_ids(os.path.join(ROOT, "Dnd", "Content", f))}
    unasked = list(bulk.generated("unasked").values())
    for p in people:
        p["leaves"] = sorted({left[w] for w in p.get("leaves", [])})
        p["entry"]["with"].pop("leaves", None)
    monsters, old = listed(monsters.values()), listed(old.values())
    for x in (*people, *monsters, *old):
        # `fly`: its end wants a fact about the fall. What Lean alone asks about is no command.
        x["words"] = sorted({afar(line, recs) for line in x["words"] if not re.match(r"fly\b|blessed-healer|share\b|hunters-mark/", line)})
    for m in monsters:
        sb = recs["stat_block_" + sheets[m["entry"]["sheet"]]["monster"]]["statBlock"]
        m["hp"] = sb["hp"]["value"]
        m["tags"] = ["trait"] * bool(sb.get("traits")) + ["aura"] * ('"emanation' in json.dumps(sb.get("traits", [])))
        m["senses"] = max([0, *(s["rangeFeet"] for s in sb.get("senses", []) if s["kind"] in ("blindsight", "truesight"))])
    areas = sorted({w for f in glob.glob(os.path.join(ROOT, "Dnd", "Content", "*.lean")) for w in re.findall(r'\("(in(?:to)?-srd-[^"]+)", \.', open(f, encoding="utf8").read())})
    higher = sorted({w for f in glob.glob(os.path.join(ROOT, "Dnd", "Content", "*.lean")) for w in re.findall(r'\("srd-([a-z-]+)[^"]*/\d", \.action', open(f, encoding="utf8").read())})
    # Regeneration and Berserk are text for the engine (F26), so with one of these no turn would end in the same way.
    with open(out, "w", encoding="utf8") as f:
        json.dump({"unasked": unasked, "areaWords": areas, "slotWords": higher, "levels": {s: recs[s.replace("-", "_")]["mechanics"]["level"] for s in spells}, "holds": sorted(s for s in spells if concentrates(recs[s.replace("-", "_")])), "monsters": [m for m in monsters if m["words"] and not re.search("oni$|shield-guardian|troll|(clay|flesh)-golem", m["entry"]["sheet"])], "people": people, "old": old}, f, indent=1)
    print(f"pool: {len(monsters)} stat blocks, {len(people)} characters of {len(features)} features, {len(items)} items and {len(spells)} spells, {len(old)} creatures of the hand-written cases")


def concentrates(r):
    return "concentration" in json.dumps(r["mechanics"].get("duration", {}))


def fits(have, more):
    """Whether two choices can be made for one character."""
    if SELF_CHOSEN & set(have) & set(more):
        return False
    return all(k not in have or have[k] == v or isinstance(v, list) and k in ("answers", "cantrips", "spells") for k, v in more.items() if k != "hp")


def people_of(rng, sheets, features, items, spells, recs):
    """Characters of each class at several levels, with as many of the features as go together, and with spells and items."""
    for cls in sorted(bulk.BODY):
        for level in LEVELS:
            if cls == "monk" and level > 9:  # its Martial Arts die outgrows the staff, and Heightened Focus and Deflect Energy have no translation
                continue
            if cls == "paladin" and level >= 10:  # nor has Aura of Courage
                continue
            if cls == "ranger" and level >= 13:  # Relentless Hunter has no translation
                continue
            for _ in range(PEOPLE_PER_LEVEL):
                words, more, lines, tags, leaves = [], {"answers": []}, set(), [cls], []
                sub = level >= 3 and rng.random() < 0.6 and not (cls == "paladin" and level >= 7 or cls == "druid" and level >= 10)  # Aura of Devotion, Nature's Ward
                own = [f for f in features if f["cls"] == cls and f["level"] <= level and f["of"].startswith(cls) and (sub or not f["sub"])]
                any_ = [f for f in features if f["of"].startswith(("species", "feat", "mastery", "orc", "dwarf")) and f["level"] <= level and (f["cls"] == cls) and (sub or not f["sub"])]
                rng.shuffle(own)
                rng.shuffle(any_)
                # All that a subclass gives without asking has to be there, because the engine has it.
                for f in [*sorted(own, key=lambda f: not f["sub"]), *any_[:2]]:
                    if not f["sub"] and rng.random() < 0.3 or not fits(more, f["more"]):
                        continue
                    for k, v in f["more"].items():
                        if k != "hp":
                            more[k] = [*dict.fromkeys([*more.get(k, []), *v])] if k in ("answers", "cantrips", "spells") else copy.deepcopy(v)
                    words += f["words"]
                    lines |= f["lines"]
                    leaves += f["leaves"]
                    tags.append(f["of"])
                more["answers"] = [w for w in more["answers"] if w != "remarkable-athlete"]  # a move after a Critical Hit, which Lean leaves to the caller
                if cls == "ranger" and sub:  # what its subclass has chosen has to be in Lean too
                    more.setdefault("huntersPrey", "woundedTargetWeaponDamage")
                    if more["huntersPrey"] == "woundedTargetWeaponDamage":
                        words.append("hunters-prey/colossus-slayer")
                    if level >= 7:
                        more.setdefault("defense", {"kind": "attackRollDefense", "selection": "opportunityAttackDisadvantage"})
                        if more["defense"]["selection"] == "opportunityAttackDisadvantage":
                            words.append("defensive-tactics/escape-the-horde")
                if cls == "rogue" and level >= 15:
                    more["moreSaves"] = ["wis", "cha"]
                if more.get("species"):  # all that it brings, because the engine has it
                    for f in features:
                        if f["more"].get("species") == more["species"] and not f["sub"] and f["words"] and f["level"] <= level and fits(more, f["more"]) and f["of"].startswith(("species", "dwarf", "orc")):
                            words += f["words"]
                            lines |= f["lines"]
                            more["answers"] = [*dict.fromkeys([*more["answers"], *f["more"].get("answers", [])])]
                if more.get("species") == "dragonborn":
                    words = [w for w in words if not w.startswith("species-dragonborn-damage-resistance")] + ["species-dragonborn-damage-resistance/green"]
                    more["ancestry"] = "green"  # the breath of the pool is
                if more.get("species") == "dwarf":
                    words.append("dwarf-dwarven-toughness")
                if bulk.BODY[cls][0].startswith("caster-") or cls == "rogue":  # with which ability a finesse weapon hits
                    more.setdefault("weaponUse", "dex")
                p = bulk.Person(cls, level, [*dict.fromkeys([*bulk.passives(cls, level), *words])], **({"subclass": bulk.SUBCLASS[cls]} if sub else {}), **copy.deepcopy(more))
                sheet = p.entry["with"]
                if "slots" in sheet:
                    lists, top = sheets["caster-" + cls], max(i + 1 for i, n in enumerate(sheet["slots"]) if n)
                    known = [s for s in lists["spells"] if s in spells and recs[s.replace("-", "_")]["mechanics"]["level"] <= top]
                    quick = [s for s in ("shield", "counterspell", "hellish-rebuke", "divine-smite", "searing-smite", "shining-smite") if s in lists["spells"]
                             and recs[s.replace("-", "_")]["mechanics"]["level"] <= top and sheet["slots"][recs[s.replace("-", "_")]["mechanics"]["level"] - 1]]
                    holds = [s for s in known if concentrates(recs[s.replace("-", "_")])]
                    chosen = [*sheet["spells"], *rng.sample(quick, min(len(quick), 2)), *rng.sample(holds, min(len(holds), 2)), *rng.sample(known, min(len(known), 3))]
                    trips = [*sheet["cantrips"], *rng.sample([c for c in lists["cantrips"] if c in spells], min(2, len([c for c in lists["cantrips"] if c in spells])))]
                    sheet["spells"], sheet["cantrips"] = [*dict.fromkeys(chosen)], [*dict.fromkeys(trips)]
                    sheet["without"] = [w for w in sheet["without"] if w not in chosen]
                    sheet["answers"] = [*sheet["answers"], *(s for s in chosen if s.endswith("-smite"))]
                    for s in (*chosen, *trips):
                        lines |= set(spells.get(s, [s]))
                    tags += ["spells"]
                for i in rng.sample(items, 2 if rng.random() < 0.7 else 0):
                    w = i["with"]
                    # Only one thing is held, a charge belongs to somebody who can cast, and what wants no armor goes to whoever wears none.
                    if i["word"] == "amulet-of-health" and cls == "barbarian":  # its Armor Class goes by Constitution
                        continue
                    if re.search("giant-strength|ogre-power", i["word"]) and sheet.get("weaponUse") == "dex":  # the engine takes the better ability of a finesse weapon
                        continue
                    held = bool(w.get("uses"))
                    if held and sheet["uses"] or i["sheet"].startswith("caster-") and "slots" not in sheet:
                        continue
                    if held and (sheet.get("offHandWeapon") or sheet.get("grip") == "two_handed"):
                        continue
                    if i["word"].endswith(("shield", "armor", "plate", "mail")) or re.search(r"-plus-\d$|armor|shield", i["word"]) or "ac" in w and sheet.get("armor"):
                        continue
                    sheet.setdefault("items", []).append(i["word"])
                    sheet["uses"] = {**sheet["uses"], **w.get("uses", {})}
                    lines |= i["words"]
                    tags.append("item:" + i["word"])
                yield {"entry": {"sheet": p.entry["sheet"], "with": sheet}, "words": sorted(lines | {"attack {foe}"}), "tags": tags, "leaves": leaves}


if __name__ == "__main__":
    main(sys.argv[1])
