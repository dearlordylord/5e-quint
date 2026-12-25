"""Traits that are text in the record, but whose text follows a pattern of the SRD. A pattern has to fit the whole
text, so nothing is left out, and the numbers are read from it. Not a mapper: `record_statBlock.trait` asks here first."""
import re

from core import Missing
from kinds.skills import ABILITY
from kinds.traits_text import forced
from lean import lst, struct, where

PATTERNS = []


def text(name, pattern):
    def register(fn):
        PATTERNS.append((name, re.compile(pattern, re.S), fn))
        return fn
    return register


def read(name, description, monster):
    """True if the text was understood."""
    known = [(p, f) for n, p, f in PATTERNS if n == name]
    for pattern, fn in known:
        m = pattern.fullmatch(description.strip())
        if m:
            fn(monster, name, m.groupdict())
            return True
    return False


def area(monster, name):
    """The fact that somebody is in the area, with a word for the caller."""
    n = monster.ident(90 + len(monster.out.words))
    fact = f"(.inside ⟨{n}⟩)"
    monster.out.words.append((f"in-{monster.record.word}-{name}", fact.strip("()")))
    return fact


def lasting(monster, condition, expiry, **more):
    """An effect of the monster: (term, id)."""
    k = monster.specials
    monster.specials += 1
    monster.out.defs.append(where(f"effect{k} : EffectKind", {
        "id": f"⟨{monster.ident(k)}⟩", "expiry": expiry, "conditions": lst([f".{condition}"]) if condition else None, **more}))
    monster.out.effects.append(f"effect{k}")
    monster.out.effect_names[str(monster.ident(k))] = []
    return f"effect{k}"


def packet(m):
    return struct({"dice": f".dice (.flat {m['dice']}) {m['sides']}", "type": f".fixed .{m['type'].lower()}"})


HURT = r"takes \d+ \((?P<dice>\d+)d(?P<sides>\d+)\) (?P<type>\w+) damage"
AURA = r"At the end of each of the [\w' ]+?'s turns, each creature (of the [\w' ]+?'s choice )?in a \d+-foot Emanation originating from the [\w' ]+? "


@text("Fire Aura", AURA + HURT + r"(?P<able> unless the [\w ]+ has the Incapacitated condition)?\.")
@text("Heat Aura", AURA + HURT + r"(?P<able>)\.")
@text("Fire Aura", AURA + HURT + r"(?P<able>)(?P<burn>\. Creatures and flammable objects in the Emanation start burning)\.")
def hot(monster, name, m):
    fact = area(monster, "aura")
    forced(monster, name, {"trigger": ".turnEnds", "role": ".target", "requires": [".hasNot .incapacitated"] if m["able"] else [],
                           "aim": f".each (.told {fact})", "shared": lst([packet(m)]), "body": ["{ op := .land false }"] + (
                               ["{ op := .applyEffect Burning.effect .target }"] if m.get("burn") else [])})
    if m.get("burn"):
        monster.out.imports.add("Dnd.Features.Burning")
        monster.out.borrow("Burning.effect")


@text("Aura of Authority", r"While in a \d+-foot Emanation originating from the (?P<who>\w+), the \w+ and its allies have Advantage on attack rolls "
      r"and saving throws, provided the \w+ doesn't have the Incapacitated condition\.")
def authority(monster, name, m):
    zone = area(monster, "aura").removeprefix("(.inside ").removesuffix(")")
    monster.auras.append(f"{{ zone := {zone}, attackModes := {{ adv := 1 }}, saveModes := .all {{ adv := 1 }} }}")


@text("Barbed Hide", r"At the start of each of its turns, the \w+ deals \d+ \((?P<dice>\d+)d(?P<sides>\d+)\) (?P<type>\w+) damage "
      r"to any creature it is grappling or any creature grappling it\.")
def barbs(monster, name, m):
    forced(monster, name, {"trigger": ".turnStarts", "role": ".target", "aim": ".each (.tied .grappled)", "shared": lst([packet(m)]),
                           "body": ["{ op := .land false }"]})


SAVE = r"(?P<ability>\w+) Saving Throw: DC (?P<dc>\d+), any (?P<whom>creature|enemy|Beast or Humanoid) that starts its turn "
WHERE = r"(in a \d+-foot Emanation originating from the \w+|in the aura|within \d+ feet of the \w+ and can see the \w+'s true form)\. "
FAILS = r"Failure: The target has the (?P<condition>\w+) condition until the start of its next turn\."
IMMUNE = r"(?P<immune> Success: The target is immune to this [\w ]+'s [\w ]+ for 24 hours\.)?"
ABLE = r"(?P<able>The [\w ]+ emanates an aura in a \d+-foot Emanation while it doesn't have the Incapacitated condition\. )?"


@text("Stench", ABLE + SAVE + WHERE + FAILS + IMMUNE)
@text("Fear Aura", ABLE + SAVE + WHERE + FAILS + IMMUNE)
@text("Vile Appearance", ABLE + SAVE + WHERE + FAILS + IMMUNE)
def foul(monster, name, m):
    """The one whose aura it is answers the start of somebody else's turn there."""
    fact = area(monster, "aura")
    bad = lasting(monster, m["condition"].lower(), ".startOfBearer 1")
    body = [f"{{ op := .saveRoll .{m['ability'].lower()[:3]} (.flat {m['dc']}) }}", f"{{ op := .applyEffect {bad} .target, guard := .notSaved }}"]
    needs = []
    if m["immune"]:
        proof = lasting(monster, None, ".never", perSource="true")
        body.append(f"{{ op := .applyEffect {proof} .target, guard := .saved }}")
    if m["whom"] == "Beast or Humanoid":
        needs.append(".ofType [.beast, .humanoid]")
    forced(monster, name, {"trigger": ".turnStarts", "role": ".enemyOfSource" if m["whom"] == "enemy" else ".other",
                           "requires": [".hasNot .incapacitated"] if m["able"] else [], "targetRequires": lst(needs) if needs else None,
                           "unless_": f"some {proof}.id" if m["immune"] else None, "occasions": f"[[.told {fact}]]", "aim": ".target", "body": body})


@text("Incorporeal Movement", r"The [\w' ]+ can move through other creatures and objects as if they were Difficult Terrain\. It " + HURT
      + r" if it ends its turn inside an object\.")
def ghostly(monster, name, m):
    n = monster.ident(90 + len(monster.out.words))
    monster.out.words.append((f"in-object-{monster.record.word}", f".inside ⟨{n}⟩"))
    forced(monster, name, {"trigger": ".turnEnds", "role": ".target", "occasions": f"[[.told (.inside ⟨{n}⟩)]]", "aim": ".self",
                           "body": ["{ op := .damage [" + packet(m) + "] }"]})


@text("Regeneration", r"The [\w' ]+ regains (?P<n>\d+) Hit Points at the start of each of its turns if it has at least 1 Hit Point\.")
def regrows(monster, name, m):
    forced(monster, name, {"trigger": ".turnStarts", "role": ".target", "aim": ".self",
                           "body": [f"{{ op := .heal (.dice (.flat 0) 1) (.flat {m['n']}) }}"]})


@text("Death Burst", r"The \w+ explodes when it dies\. (?P<ability>\w+) Saving Throw: DC (?P<dc>\d+), each creature in a \d+-foot Emanation "
      r"originating from the \w+\. Failure: \d+ \((?P<dice>\d+)d(?P<sides>\d+)\) (?P<type>\w+) damage(?P<second>)\. Success: Half damage\.")
@text("Death Throes", r"The \w+ explodes when it dies\. (?P<ability>\w+) Saving Throw: DC (?P<dc>\d+), each creature in a \d+-foot Emanation "
      r"originating from the \w+\. Failure: \d+ \((?P<dice>\d+)d(?P<sides>\d+)\) (?P<type>\w+) damage plus \d+ \((?P<second>\d+d\d+)\) (?P<type2>\w+) damage\. "
      r"Success: Half damage\. Failure or Success: If the \w+ dies outside the Abyss, it gains a new body instantly, reviving with all its Hit Points somewhere in the Abyss\.")
def explodes(monster, name, m):
    """It dies when it drops to 0 Hit Points, once. Who is near is told with the answer, which cannot be declined."""
    fact = area(monster, "burst")
    packets = [packet(m)]
    if m["second"]:
        dice, sides = m["second"].split("d")
        packets.append(packet({"dice": dice, "sides": sides, "type": m["type2"]}))
    use = f"⟨{monster.ident(0)}⟩"
    monster.pools.append((use, 1))
    n = monster.traits
    forced(monster, name, {"trigger": ".dropped", "role": ".target", "aim": f".each (.told {fact})", "shared": lst(packets),
                           "forced": "false", "compulsory": "true", "posthumous": "true", "cost": f"{{ resource := some ({use}, 1) }}",
                           "body": [f"{{ op := .saveDamage .{m['ability'].lower()[:3]} (.flat {m['dc']}) }}"]})
    monster.out.verbs.append((f"srd-{monster.record.word}.death", "reaction", monster.ident(60 + n)))


@text("Undead Fortitude", r"If damage reduces the zombie to 0 Hit Points, it makes a Constitution saving throw \(DC (?P<dc>\d+) plus the damage taken\) "
      r"unless the damage is Radiant or from a Critical Hit\. On a successful save, the zombie drops to 1 Hit Point instead\.")
def fortitude(monster, name, m):
    forced(monster, name, {"trigger": ".wouldDrop", "role": ".target", "occasions": "[[.notDealt [.radiant], .notCritical]]", "aim": ".self",
                           "body": [f"{{ op := .saveRoll .con (.damagePlus {m['dc']}) }}", "{ op := .survive, guard := .saved }"]})


@text("Bloodied Fury", r"While Bloodied, the [\w' ]+ has Advantage on attack rolls(?P<saves>)\.")
@text("Bloodied Frenzy", r"While Bloodied, the [\w' ]+ has Advantage on attack rolls(?P<saves> and saving throws)?\.")
def bloodied(monster, name, m):
    more = ", saveModes := .all { adv := 1 }" if m["saves"] else ""
    monster.while_("contribution", "{ attackModes := { adv := 1 }" + more + " }", ".bloodied")


@text("Blurred Form", r"Attack rolls against the [\w' ]+ are made with Disadvantage unless the [\w' ]+ has the Incapacitated condition\.")
def blurred(monster, name, m):
    monster.while_("contribution", "{ defenseModes := { dis := 1 } }", ".hasNot .incapacitated")


@text("Blood Frenzy", r"The [\w' ]+ has Advantage on attack rolls against any creature that doesn't have all its Hit Points\.")
def blood(monster, name, m):
    monster.while_("versus", "[([.hurt], { adv := 1 })]")


@text("Bloodied Fury", r"The [\w' ]+ has Advantage on melee attack rolls while it is Bloodied\.")
def bloodied_melee(monster, name, m):
    monster.while_("modifiers", "[{ of := [.withoutTag .ranged], modes := { adv := 1 } }]", ".bloodied")


@text("Mucus Cloud", r"While underwater, the (?P<who>\w+) is surrounded by mucus\. (?P<ability>\w+) Saving Throw: DC (?P<dc>\d+), each creature in a "
      r"5-foot Emanation originating from the \w+ at the end of the \w+'s turn\. Failure: The target is cursed\. Until the curse ends, the target's skin "
      r"becomes slimy, the target can breathe air and water, and it can't regain Hit Points unless it is underwater\. While the cursed creature is outside a "
      r"body of water, the creature takes 6 \(1d12\) Acid damage at the end of every 10 minutes unless moisture is applied to its skin before those minutes have passed\.")
def mucus(monster, name, m):
    """The 10 minutes are longer than a battle."""
    fact = area(monster, "mucus")
    monster.out.words.append(("underwater", ".inside underwater"))
    curse = lasting(monster, None, ".never", dry="some underwater")
    forced(monster, name, {"trigger": ".turnEnds", "role": ".target", "occasions": "[[.told (.inside underwater)]]", "aim": f".each (.told {fact})",
                           "body": [f"{{ op := .saveRoll .{m['ability'].lower()[:3]} (.flat {m['dc']}) }}", f"{{ op := .applyEffect {curse} .target, guard := .notSaved }}"]})


LIGHT = {"in sunlight": ("sunlight", "in-sunlight"), "in Bright Light": ("brightLight", "in-bright-light")}


@text("Light Sensitivity", r"While (?P<where>in Bright Light), the [\w' ]+ has Disadvantage on (?P<what>attack rolls)\.")
@text("Sunlight Sensitivity", r"While (?P<where>in sunlight), the [\w' ]+ has Disadvantage on (?P<what>ability checks and attack rolls)\.")
@text("Sunlight Weakness", r"While (?P<where>in sunlight), the [\w' ]+ has Disadvantage on (?P<what>D20 Tests)\.")
def dazzled(monster, name, m):
    zone, word = LIGHT[m["where"]]
    fields = {"attack rolls": ["attackModes"], "ability checks and attack rolls": ["attackModes", "checkModes"],
              "D20 Tests": ["attackModes", "checkModes", "saveModes"]}[m["what"]]
    monster.auras.append(f"{{ zone := {zone}, members := .selfInside, awake := false, "
                         + ", ".join(f"{f} := {'' if f == 'attackModes' else '.all '}{{ dis := 1 }}" for f in fields) + " }")
    monster.out.words.append((word, f".inside {zone}"))


@text("Flyby", r"The [\w' ]+ doesn't provoke an Opportunity Attack when it (?P<how>flies|moves) out of an enemy's reach\.")
@text("Agile", r"The [\w' ]+ doesn't provoke an Opportunity Attack when it (?P<how>flies|moves) out of an enemy's reach\.")
def flies_by(monster, name, m):
    monster.while_("slips", "[.fly]" if (m["how"] or "").startswith("fl") else "[.walk, .fly, .swim, .climb, .burrow]")


@text("Swarm", r"The swarm can occupy another creature's space and vice versa, and the swarm can move through any opening large enough for a Tiny \w+\. "
      r"The swarm can't regain Hit Points or gain Temporary Hit Points\.")
def swarms(monster, name, m):
    monster.add("noHeal", "1"), monster.add("noTempHp", "1")


@text("Running Water", r"The vampire takes (?P<n>\d+) (?P<type>\w+) damage if it ends its turn in running water\.")
def runs(monster, name, m):
    monster.out.words.append(("in-running-water", ".inside runningWater"))
    forced(monster, name, {"trigger": ".turnEnds", "role": ".target", "occasions": "[[.told (.inside runningWater)]]", "aim": ".self",
                           "body": ["{ op := .damage [" + fixed(m) + "] }"]})


@text("Sunlight", r"The vampire takes (?P<n>\d+) (?P<type>\w+) damage if it starts its turn in sunlight\. While in sunlight, it has Disadvantage on attack rolls and ability checks\.")
def burns_in_sunlight(monster, name, m):
    dazzled(monster, name, {"where": "in sunlight", "what": "ability checks and attack rolls"})
    forced(monster, name, {"trigger": ".turnStarts", "role": ".target", "occasions": "[[.told (.inside sunlight)]]", "aim": ".self",
                           "body": ["{ op := .damage [" + fixed(m) + "] }"]})


def fixed(m):
    return struct({"dice": ".dice (.flat 0) 1", "bonus": f".flat {m['n']}", "type": f".fixed .{m['type'].lower()}"})


@text("Bound", r"The guardian is magically bound to an amulet\. While the guardian and its amulet are on the same plane of existence, the amulet's wearer can "
      r"telepathically call the guardian to travel to it, and the guardian knows the distance and direction to the amulet\. If the guardian is within 60 feet of the "
      r"amulet's wearer, half of any damage the wearer takes \(round up\) is transferred to the guardian\.")
def bound(monster, name, m):
    """Who wears the amulet, and is near enough, the caller says: `wears-its-amulet`."""
    fact = f"(.inside ⟨{monster.ident(90 + len(monster.out.words))}⟩)"
    monster.out.words.append(("wears-its-amulet", fact.strip("()")))
    n = monster.traits
    forced(monster, name, {"trigger": ".wouldTake", "role": ".anyone", "occasions": f"[[.told {fact}]]", "aim": ".self", "forced": "false", "compulsory": "true",
                           "cost": "{ budget := { extras := 1 } }", "body": ["{ op := .deed (.split true) }"]})
    monster.out.verbs.append((f"srd-{monster.record.word}.take-half", "reaction", monster.ident(60 + n)))


@text("Training", r"The [\w' ]+ has proficiency in one skill of the GM's choice and has Advantage whenever it makes an ability check using that skill\.")
def training(monster, name, m):
    sb = monster.record.raw["statBlock"]
    proficiency = 2 + (max(1, int(monster.record.raw["challengeRating"])) - 1) // 4
    monster.trained = [(s, (sb["abilityScores"][a] - 10) // 2 + proficiency) for s, a in ABILITY.items()]


WEAR = (r"Nonmagical ammunition is destroyed immediately after hitting the (?P<who>\w+) and dealing any damage\. Any nonmagical weapon takes a cumulative "
        r"−1 penalty to attack rolls immediately after dealing damage to the \w+ and coming into contact with it\. The weapon is destroyed if the penalty "
        r"reaches −5\. The penalty can be removed by casting the Mending spell on the weapon\.")


@text("Corrosive Form", r"A creature that hits the \w+ with a melee attack roll " + HURT + r"\. " + WEAR
      + r" In 1 minute, the \w+ can eat through 2 feet of nonmagical wood or metal\.")
@text("Corrosive Form", WEAR + r"\s+The \w+ can eat through 2-inch-thick, nonmagical metal or wood in 1 round\.")
def corrosive(monster, name, m):
    """What can be destroyed is a weapon of the attacker: the caller knows whether it is magical, and no longer attacks with
    one that is gone, as with ammunition. A weapon is one of the first six attacks of a sheet."""
    record, base = monster.record, monster.ident(0)
    record.ignored["corrosion"] = "a weapon that is destroyed is not used any more: the caller says `out-of-range`"
    monster.out.words.append(("corrodes", ".inside corrodible"))
    monster.out.reactions.append(f"((List.range 6).flatMap fun n => [corrosion ⟨{base}⟩ {base + 70} n false, corrosion ⟨{base}⟩ {base + 70} n true])")
    monster.out.effects.append(f"((List.range 6).map (corroded {base + 70}))")
    for n in range(6):
        monster.out.effect_names[str(base + 70 + n)] = []
    if m.get("dice"):
        for dead in ("", "true"):
            forced(monster, name + dead, {"trigger": ".struck", "role": ".target", "occasions": "[[.melee]]", "aim": ".source",
                                          "posthumous": dead or None, "body": ["{ op := .damage [" + packet(m) + "] }"]})


@text("Fire Form", r"The \w+ can move through a space as narrow as 1 inch without expending extra movement to do so, and it can enter a creature's space and "
      r"stop there\. The first time it enters a creature's space on a turn, that creature " + HURT + r"\.")
def fire_form(monster, name, m):
    n = monster.ident(90 + len(monster.out.words))
    monster.out.words.append((f"into-space-of-{monster.record.word}", f".enters ⟨{n}⟩"))
    mark = f"{{ id := {monster.ident(60 + monster.traits)} }}"
    forced(monster, name, {"trigger": "(.announced stepTag)", "role": ".target", "aim": f".each (.told (.enters ⟨{n}⟩))",
                           "eachRequires": f"[.unmarked {mark}]", "body": [f"{{ op := .mark {mark} .target }}", "{ op := .damage [" + packet(m) + "] }"]})


@text("Water Susceptibility", r"The \w+ " + HURT + r" for every 5 feet the \w+ moves in water or for every gallon of water splashed on it\.")
def dissolves(monster, name, m):
    """Each step is 5 feet."""
    monster.record.ignored["Water Susceptibility: splashing"] = "nothing in a battle of the model splashes water"
    monster.out.words.append(("underwater", ".inside underwater"))
    forced(monster, name, {"trigger": "(.announced stepTag)", "role": ".target", "occasions": "[[.told (.inside underwater)]]", "aim": ".self",
                           "body": ["{ op := .damage [" + packet(m) + "] }"]})


@text("Gibbering", r"The \w+ babbles incoherently while it doesn't have the Incapacitated condition\. (?P<ability>\w+) Saving Throw: DC (?P<dc>\d+), any creature "
      r"that starts its turn within 20 feet of the \w+ while it is babbling\. Failure: The target rolls 1d8 to determine what it does during the current turn:\s+"
      r"- 1–4\. The target does nothing\.\s+- 5–6\. The target takes no action or Bonus Action and uses all its movement to move in a random direction\.\s+"
      r"- 7–8\. The target makes a melee attack against a randomly determined creature within its reach or does nothing if it can't make such an attack\.")
def gibbers(monster, name, m):
    fact = area(monster, "babble")
    erratic(monster)
    forced(monster, name, {"trigger": ".turnStarts", "role": ".other", "requires": [".hasNot .incapacitated"], "occasions": f"[[.told {fact}]]", "aim": ".target",
                           "body": [f"{{ op := .saveRoll .{m['ability'].lower()[:3]} (.flat {m['dc']}) }}",
                                    "{ op := .roll 8, guard := .notSaved }"] + [f"{{ op := .applyEffect Erratic.{k} .target, guard := .rolled {a} {b} }}"
                                                                               for a, b, k in ((1, 4, "still"), (5, 6, "wanders"), (7, 8, "lashes"))]})


def erratic(monster):
    monster.out.imports.add("Dnd.Features.Erratic")
    for k in ("still", "wanders", "lashes"):
        monster.out.borrow(f"Erratic.{k}")


BERSERK = (r"Whenever the golem starts its turn Bloodied, roll 1d6\. On a 6, the golem goes berserk\. On each of its turns while berserk, the golem attacks the "
           r"nearest creature it can see\. If no creature is near enough to move to and attack, the golem attacks an object\. Once the golem goes berserk, it "
           r"(continues to be berserk|remains so) until it is destroyed or it is no longer Bloodied\.")
CALM = (r"\s+The golem's creator, if within 60 feet of the berserk golem, can try to calm it by taking an action to make a DC 15 Charisma \(Persuasion\) check; "
        r"the golem must be able to hear its creator\. If this check succeeds, the golem ceases being berserk until the start of its next turn, at which point it "
        r"resumes rolling for the Berserk trait again if it is still Bloodied\.")


@text("Berserk", BERSERK)
@text("Berserk", BERSERK + r"(?P<calm>" + CALM + ")")
def berserk(monster, name, m):
    """An order, not a number: whoever plays the golem sees the effect, and knows who is near."""
    if m.get("calm"):
        monster.record.cut("trait Berserk: calming it down")
    monster.record.ignored["trait:Berserk, whom it attacks"] = "who is nearest is for the caller, who plays the golem and sees that it is berserk"
    mad = lasting(monster, None, ".never")
    forced(monster, name, {"trigger": ".turnStarts", "role": ".target", "requires": [".bloodied", f".lacksEffect {mad}.id"], "aim": ".self",
                           "body": ["{ op := .roll 6 }", f"{{ op := .applyEffect {mad} .target, guard := .rolled 6 6 }}"]})
    forced(monster, name + " ends", {"trigger": ".turnStarts", "role": ".target", "requires": [".notBloodied", f".hasEffect {mad}.id"], "aim": ".self",
                                     "body": [f"{{ op := .endEffect (.kind {mad}.id) .target }}"]})


SOAKS = r"Whenever the [\w ]+ is subjected to (?P<type>\w+) damage, it "
for word in ("Acid", "Fire", "Lightning"):
    @text(f"{word} Absorption", SOAKS + r"(?P<none>takes no damage and instead )?regains a number of Hit Points equal to the \w+ damage dealt\.")
    def absorbs(monster, name, m):
        t = m["type"].lower()
        if m["none"] and t not in monster.record.raw["statBlock"].get("immunities", {}).get("damageTypes", []):
            monster.immune.append(f".{t}")
        monster.while_("absorbs", f"[.{t}]")


@text("Aversion to Fire", r"If the golem takes (?P<type>\w+) damage, it has Disadvantage on attack rolls and ability checks until the end of its next turn\.")
def shies(monster, name, m):
    until_next(monster, name, m["type"], contribution="{ attackModes := { dis := 1 }, checkModes := .all { dis := 1 } }")


@text("Freeze", r"If the elemental takes (?P<type>\w+) damage, its Speed decreases by (?P<feet>\d+) feet until the end of its next turn\.")
def freezes(monster, name, m):
    until_next(monster, name, m["type"], speed=f"{{ plus := -{int(m['feet']) // 5} }}")


def until_next(monster, name, kind, **what):
    """The end of its next turn, whoever's turn it is now."""
    bad = lasting(monster, None, ".endOfBearer 1", **what)
    forced(monster, name, {"trigger": ".damaged", "role": ".target", "requires": [], "occasions": f"[[.dealt [.{kind.lower()}]]]", "aim": ".self",
                           "body": [f"{{ op := .applyEffect {bad} .target }}"]})
