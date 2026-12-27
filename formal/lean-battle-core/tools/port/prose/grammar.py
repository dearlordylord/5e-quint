"""The closed grammar: every sentence that the parser understands is here, under a name.

A pattern has to fit a whole clause. A sentence is one clause, or clauses with `and` or a comma between them, and it is read
only if exactly one way to cut it up has a pattern for every piece. Two different readings are an error, not a choice.

A pattern gives nodes of the intermediate form (README.md, "The intermediate form"). It says what the prose says. Whether Lean has a word
for the node is not asked here: that is up to the mappers in `shapes.py`.

Macros: <self> the creature as its own prose calls it, <name> an action of the same stat block, <T> the target, <n> a number, <dice> `10 (2d6 + 3)`, <cs> conditions, <size>, <dur>.
"""
import functools
import re

CONDITIONS = ["Blinded", "Charmed", "Deafened", "Frightened", "Grappled", "Incapacitated", "Invisible", "Paralyzed", "Petrified",
              "Poisoned", "Prone", "Restrained", "Stunned", "Unconscious"]
TYPES = ["Acid", "Bludgeoning", "Cold", "Fire", "Force", "Lightning", "Necrotic", "Piercing", "Poison", "Psychic", "Radiant", "Slashing", "Thunder"]
SIZES = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"]
CREATURE_TYPES = ["Aberration", "Beast", "Celestial", "Construct", "Dragon", "Elemental", "Fey", "Fiend", "Giant", "Humanoid",
                  "Monstrosity", "Ooze", "Plant", "Undead"]
ABILITIES = {"Strength": "str", "Dexterity": "dex", "Constitution": "con", "Intelligence": "int", "Wisdom": "wis", "Charisma": "cha"}

COND = "(?:" + "|".join(CONDITIONS) + ")"
MACROS = {
    "T": r"(?:[Tt]he target|[Ii]t)",
    "dice": r"\d+(?: \(\d+d\d+(?: [+-] \d+)?\))?",
    "type": "(?:" + "|".join(TYPES) + ")",
    "size": "(?:" + "|".join(SIZES) + ")",
    "ctype": "(?:" + "|".join(CREATURE_TYPES) + ")",
    "cs": COND + "(?:, " + COND + ")*(?:,? and " + COND + ")?",
    "ability": "(?:" + "|".join(ABILITIES) + ")",
    "dur": r"(?:until the (?:start|end) of (?:its|the target's|the <self>'s) (?:next )?turn|for (?:\d+|the next \d+) (?:minutes?|hours?))",
}


class Unparsed(Exception):
    """A sentence or a part of an entry that no pattern consumes."""


class Mismatch(Exception):
    """Two numbers of the prose, or of the prose and the stat block, that do not fit."""


class Ambiguous(Exception):
    """Two patterns read one sentence in two ways."""


PATTERNS = []


def says(name, contexts, pattern):
    """`contexts`: where in an entry the clause may stand. The function gets the match and the entry, and gives nodes."""
    def register(fn):
        PATTERNS.append((name, set(contexts.split()), pattern, fn))
        return fn
    return register


def expand(pattern, own):
    """`own`: the words of one stat block, <self> and <name>."""
    return re.sub(r"(?<!\?P)<(\w+)>", lambda m: dict(own)[m[1]] if m[1] in dict(own) else expand(MACROS[m[1]], own), pattern)


@functools.cache
def compiled(own):
    return [(name, contexts, re.compile(expand(p, own)), fn) for name, contexts, p, fn in PATTERNS]


CUT = re.compile(r", and |; and |; | and |, ")


def read(sentence, context, entry):
    """Adds the nodes of one sentence to `entry.here`, where the next clause finds them. `entry.used` notes the patterns."""
    body = sentence[:-1] if sentence.endswith(".") else sentence
    readings = _readings(body, context, entry.macros)
    if not readings:
        raise Unparsed(sentence)
    if len(readings) > 1:
        raise Ambiguous(f"{sentence} :: {[[p[0] for p, _ in r] for r in readings]}")
    for (name, fn), m in readings[0]:
        entry.used.append(name)
        entry.here += fn(m, entry) or []


def _readings(body, context, own):
    """Every way to cut the sentence into clauses that all have a pattern. As few cuts as possible come first, and a reading that only
    cuts a clause of another one further does not count."""
    whole = [[((name, fn), m)] for name, contexts, regex, fn in compiled(own) if context in contexts and (m := regex.fullmatch(body))]
    if whole:
        return whole
    out = []
    for cut in CUT.finditer(body):
        left = [((name, fn), m) for name, contexts, regex, fn in compiled(own) if context in contexts and (m := regex.fullmatch(body[:cut.start()]))]
        if left:
            for rest in _readings(body[cut.end():], context, own):
                out += [[first] + rest for first in left]
    return out


# ---------------------------------------------------------------- pieces

def amount(text, entry):
    """`10 (2d6 + 3)`. The average has to be that of the dice."""
    m = re.fullmatch(r"(\d+)(?: \((\d+)d(\d+)(?: ([+-]) (\d+))?\))?", text)
    average = int(m[1])
    if not m[2]:
        return {"kind": "fixed", "static": average}
    dice, sides, flat = int(m[2]), int(m[3]), int(m[5] or 0) * (-1 if m[4] == "-" else 1)
    if average != max(1, dice * (sides + 1) // 2 + flat):
        raise Mismatch(f"{text}: the dice are {dice * (sides + 1) // 2 + flat} on average")
    entry.checked("average")
    expr = {"dice": dice, "dieSize": sides}
    if flat:
        expr["flat"] = flat
    return {"kind": "fixed", "expr": expr, "static": average}


def words(text):
    return [w.lower() for w in re.findall(COND, text)]


def duration(text, entry):
    """Whose turn it is about. In a sentence about the target, `its` is the target's."""
    m = re.fullmatch(r"until the (start|end) of (.+?) (next )?turn", text)
    if m:
        whose = "target" if m[2] in ("its", "the target's") else "source"
        return {"kind": f"{whose}_{'next' if m[3] else 'current'}_turn_{m[1]}"}
    m = re.fullmatch(r"for (?:the next )?(\d+) (minute|hour)s?", text)
    return {"kind": m[2] + "s", m[2] + "s": int(m[1])}


def last(entry, what="conditions"):
    """The node that a later sentence says more about."""
    for node in reversed(entry.here):
        for inner in [node] + list(reversed(node.get("effects", []))):
            if inner["kind"] == what:
                return inner
    raise Unparsed(f"nothing before it is a {what} that this sentence could be about")


def conditions(names, **more):
    return {"kind": "conditions", "conditions": names, **{k: v for k, v in more.items() if v is not None}}


# ---------------------------------------------------------------- what is done to the target

ALL = "hit fail success second"
BAD = "hit fail second"


@says("damage", ALL, r"(?:the target takes an extra )?(?P<list><dice> <type> damage(?: plus <dice> <type> damage)*)")
def damage(m, entry):
    out = []
    for part in m["list"].split(" plus "):
        n, type_ = re.fullmatch(r"(.+) (\w+) damage", part).groups()
        out.append({"kind": "damage", "amount": amount(n, entry), "damageType": type_.lower()})
    return out


@says("damage of the chosen type", BAD, r"(?:(?P<list><dice> <type> damage) plus )?(?P<n><dice>) damage of the type chosen for the Draconic Origin trait")
def chosen(m, entry):
    first = []
    if m["list"]:
        n, type_ = re.fullmatch(r"(.+) (\w+) damage", m["list"]).groups()
        first = [{"kind": "damage", "amount": amount(n, entry), "damageType": type_.lower()}]
    return first + [{"kind": "damage", "amount": amount(m["n"], entry), "damageType": {"kind": "chosen_with_the_stat_block"}}]


@says("other damage under a condition", BAD,
      r"(?P<a><dice>) (?P<t><type>) damage(?:, or |\u2014or )(?P<b><dice>) (?P=t) damage if (?P<when>the target is Bloodied|the swarm is Bloodied"
      r"|the target is Grappled by the <self>|the <self> had Advantage on the attack roll|the <self> moved (?P<feet>\d+)\+ feet straight toward the target immediately before the hit)"
      r"(?:\u2014plus (?P<c><dice>) (?P<t2><type>) damage)?")
def other_damage(m, entry):
    when = {"the target is Bloodied": "target_bloodied", "the swarm is Bloodied": "source_bloodied"}.get(
        m["when"], "target_grappled_by_source" if "Grappled" in m["when"] else "source_charged")
    if m["when"].endswith("had Advantage on the attack roll"):
        a, b = amount(m["a"], entry), amount(m["b"], entry)
        x, y = a.get("expr", {}), b.get("expr", {})
        if x.get("dieSize") != y.get("dieSize") or x.get("flat") != y.get("flat") or m["c"] or x["dice"] >= y["dice"]:
            raise Unparsed(m[0])
        more = {"dice": y["dice"] - x["dice"], "dieSize": x["dieSize"]}
        return [{"kind": "damage", "amount": a, "damageType": m["t"].lower()}, bonus_damage(more, m["t"])]
    out = [{"kind": "damage_unless", "amount": amount(m["a"], entry), "damageType": m["t"].lower(),
            "when": {"kind": when, **({"feet": int(m["feet"])} if m["feet"] else {})}, "otherwise": amount(m["b"], entry)}]
    if m["c"]:
        out.append({"kind": "damage", "amount": amount(m["c"], entry), "damageType": m["t2"].lower()})
    return out


def bonus_damage(expr, type_):
    return {"kind": "conditional_bonus_damage", "when": {"kind": "attack_roll_had_advantage"}, "damageType": type_.lower(),
            "amount": {"kind": "fixed", "expr": expr, "static": expr["dice"] * (expr["dieSize"] + 1) // 2}}


@says("more damage with Advantage", BAD, r"plus (?P<n><dice>) (?P<t><type>) damage if the attack roll had Advantage")
def with_advantage(m, entry):
    return [{**bonus_damage({"dice": 1, "dieSize": 1}, m["t"]), "amount": amount(m["n"], entry)}]


HOLD = r"(?P<held> from (?:one of \w+|both|all \w+)(?: of the <self>'s)?(?: front)? \w+)?"


@says("condition", ALL, r"(?:(?:<T> )?(?:has|also has) )the (?P<cs><cs>) conditions?(?: (?P<dur><dur>))?")
def condition(m, entry):
    names = words(m["cs"])
    d = duration(m["dur"], entry) if m["dur"] else None
    out = []
    if "prone" in names and len(names) > 1:
        raise Unparsed("Prone together with other conditions")
    out.append(conditions(names, expiresAt=d))
    return out


@says("condition while the chain holds", BAD, r"the target has the (?P<c>Restrained) condition (?P<dur><dur>), at which point the chain disappears")
def chained(m, entry):
    return [conditions([m["c"].lower()], expiresAt=duration(m["dur"], entry))]


@says("grapple", BAD, r"(?:<T> )?has the Grappled condition \(escape DC (?P<dc>\d+)\)" + HOLD)
def grapple(m, entry):
    entry.escape_dc(int(m["dc"]))
    held = m["held"] and m["held"].strip()
    return [conditions(["grappled"], escapeDc=int(m["dc"]), heldBy=held)]


@says("condition while grappled", BAD, r"(?:(?:<T> )?has the (?P<cs><cs>) conditions? until the grapple ends|(?:While Grappled|Until the grapple ends), the target has the (?P<ds><cs>) conditions?)")
def while_grappled(m, entry):
    node = last(entry)
    if "grappled" not in node["conditions"] or "escapeDc" not in node:
        raise Unparsed("no grapple before it")
    node["conditions"] = node["conditions"] + words(m["cs"] or m["ds"])
    entry.checked("the grapple it belongs to")
    return []


@says("condition while another lasts", BAD,
      r"(?:While (?!Grappled)(?P<a><cs>)|While it has the (?P<c><cs>) condition), the target (?:also )?has the (?P<b><cs>) conditions?(?P<early>, which ends early if the target takes (?:any )?damage(?: or a creature within 5 feet of it takes an action to wake it)?)?")
def linked(m, entry):
    node = last(entry)
    if words(m["a"] or m["c"]) != node["conditions"]:
        raise Unparsed("the condition before it is another one")
    more = {"kind": "conditions", "conditions": words(m["b"])}
    if m["early"]:
        more["endsOn"] = ["target_takes_damage"] + (["woken_by_action"] if "wake" in m["early"] else [])
    node.setdefault("whileItLasts", []).append(more)
    return []


@says("cannot use while a condition lasts", BAD,
      r"While Poisoned, the (?:target|creature) can take either an action or a Bonus Action on its turn, not both, and it can't take Reactions")
def slowed(m, entry):
    last(entry).setdefault("whileItLasts", []).append({"kind": "action_or_bonus_action_and_no_reaction"})


@says("damage while a condition lasts", BAD, r"While (?P<c>Poisoned|Restrained), the target takes (?P<n><dice>) (?P<t><type>) damage at the (?P<when>start|end) of each of its turns")
def suffering(m, entry):
    node = last(entry)
    if node["conditions"] != [m["c"].lower()]:
        raise Unparsed("the condition before it is another one")
    node.setdefault("whileItLasts", []).append(
        {"kind": "damage", "amount": amount(m["n"], entry), "damageType": m["t"].lower(), "at": f"target_turn_{m['when']}"})


@says("no healing while a condition lasts", BAD, r"(?:While Poisoned|Until this poison ends), the target can't regain Hit Points")
def no_healing(m, entry):
    last(entry).setdefault("whileItLasts", []).append({"kind": "no_healing"})


@says("damage while grappled", BAD, r"[Uu]ntil the grapple ends, the target can't cast spells with a Verbal component and takes (?P<n><dice>) (?P<t><type>) damage at the start of each of the <self>'s turns")
def squeezed(m, entry):
    last(entry).setdefault("whileItLasts", []).extend([{"kind": "no_verbal_spells"},
        {"kind": "damage", "amount": amount(m["n"], entry), "damageType": m["t"].lower(), "at": "source_turn_start"}])


@says("cannot teleport while grappled", BAD, r"Until the grapple ends, the target has the Restrained condition and can't teleport")
def held_fast(m, entry):
    node = last(entry)
    if node["conditions"] != ["grappled"]:
        raise Unparsed("no grapple before it")
    node["conditions"] = ["grappled", "restrained"]
    return [{"kind": "ignored", "why": "places are not part of the model: the caller sees to it that nobody teleports"}]


@says("not a target of the tail", BAD, r"While Grappled, the target has the Restrained condition and can't be targeted by the <self>'s Tail")
def not_the_tail(m, entry):
    node = last(entry)
    node["conditions"] = ["grappled", "restrained"]
    node.setdefault("whileItLasts", []).append({"kind": "not_a_target_of", "attack": "Tail"})


@says("grapple is hard to escape", BAD, r"Ability checks made to escape this grapple have Disadvantage")
def sticky(m, entry):
    last(entry)["escapeMode"] = "disadvantage"


@says("repeats the save each turn", BAD + " staged",
      r"(?:(?:the target |[Ii]t |The target )?repeats the save at the end of each of its turns|At the end of each of its turns, the target repeats the save), ending the effect on itself on a success")
def repeats(m, entry):
    last(entry)["repeatSave"] = {"at": "target_turn_end"}


@says("minute at most", BAD, r"After 1 minute, it succeeds automatically")
def at_most(m, entry):
    node = last(entry)
    if "repeatSave" not in node:
        raise Unparsed("no repeated save before it")
    node["repeatSave"]["succeedsAfterMinutes"] = 1


@says("one repeated save", "first fail", r"(?P<T><T>) has the (?P<c>Incapacitated) condition until the end of its next turn, (?:at which point|when) it repeats the save")
def once(m, entry):
    entry.staged = True
    return [conditions([m["c"].lower()], repeatOnce={"at": "target_next_turn_end"})]


@says("one repeated save, if it lasts", "first", r"(?:(?:the target |[Ii]t |The target )?repeats the save at the end of its next turn if it is still Restrained, ending the effect on itself on a success)")
def once_if(m, entry):
    node = last(entry)
    if node["conditions"] != ["restrained"]:
        raise Unparsed("not Restrained")
    entry.staged = True
    node["repeatOnce"] = {"at": "target_next_turn_end"}


@says("first condition", "first", r"(?:<T> )?has the (?P<c>Restrained|Poisoned) condition")
def first_condition(m, entry):
    return [conditions([m["c"].lower()])]


@says("instead of the first condition", "second", r"The target has the Petrified condition,? instead of the Restrained condition(?:, (?P<dur>for 24 hours))?")
def instead(m, entry):
    return [conditions(["petrified"], expiresAt=duration(m["dur"], entry) if m["dur"] else None)]


@says("damage or waking ends it", BAD, r"This effect ends for the target if it takes damage or a creature within 5 feet of it takes an action to wake it")
def wakes(m, entry):
    last(entry)["endsOn"] = ["target_takes_damage", "woken_by_action"]


@says("pushed", ALL, r"(?:<T> )?is pushed (?:up to )?(?P<n>\d+) feet straight away from the <self>")
def pushed(m, entry):
    return [{"kind": "forced_movement", "direction": "away", "feet": int(m["n"])}]


@says("pushes or pulls", ALL, r"the <self> (?:(?P<push>pushes the target (?:up to )?(?P<a>\d+) feet straight away from itself)|(?:pulls|moves) the target (?:up to )?(?P<b>\d+) feet straight toward itself)")
def pulls(m, entry):
    return [{"kind": "forced_movement", "direction": "away" if m["push"] else "toward", "feet": int(m["a"] or m["b"])}]


@says("no Reactions", BAD, r"(?:<T> )?can't take Reactions (?P<dur><dur>)")
def no_reactions(m, entry):
    return [{"kind": "cannot_use", "counters": ["reaction"], "expiresAt": duration(m["dur"], entry)}]


@says("Speed 0", BAD, r"the target's Speed is 0 (?P<dur><dur>)")
def halted(m, entry):
    return [{"kind": "speed", "to": 0, "expiresAt": duration(m["dur"], entry)}]


@says("slower", BAD, r"(?:the target's|its) Speed (?:decreases by (?P<n>\d+) feet|(?P<half>is halved)) (?P<dur><dur>)")
def slower(m, entry):
    return [{"kind": "speed", "change": "half" if m["half"] else -int(m["n"]), "expiresAt": duration(m["dur"], entry)}]


@says("next attack roll of the target", BAD, r"(?:the target )?has Disadvantage on the next attack roll it makes before the end of its next turn")
def next_attack(m, entry):
    return [{"kind": "next_attack_roll", "by": "target", "mode": "disadvantage", "expiresAt": {"kind": "target_next_turn_end"}}]


@says("next attack roll of the source", BAD, r"the <self> has Advantage on the next attack roll it makes before the end of this turn")
def next_own(m, entry):
    return [{"kind": "next_attack_roll", "by": "source", "mode": "advantage", "expiresAt": {"kind": "current_turn_end"}}]


@says("next attack roll against the target", BAD, r"the next attack roll made against the target before the start of the <self>'s next turn has Advantage")
def next_against(m, entry):
    return [{"kind": "next_attack_roll", "against": "target", "mode": "advantage", "expiresAt": {"kind": "source_next_turn_start"}}]


@says("maximum goes down", BAD + " either", r"(?:(?:[Tt]he target's|its) Hit Point maximum decreases by an amount equal to the (?:(?P<t><type>) )?damage taken)")
def drains(m, entry):
    return [{"kind": "decrease_hit_point_maximum", "byDamageOf": m["t"].lower() if m["t"] else "all"}]


@says("the source heals as much", BAD, r"the <self> regains Hit Points equal to that amount")
def feeds(m, entry):
    return [{"kind": "source_heals", "by": "that_damage"}]


@says("worse saves for Concentration", BAD, r"the target has Disadvantage on saving throws to maintain Concentration until the end of its next turn")
def distracted(m, entry):
    return [{"kind": "roll_modifier", "of": "concentration_saves", "mode": "disadvantage", "expiresAt": {"kind": "target_next_turn_end"}}]


@says("lower Armor Class", BAD, r"the target takes a -(?P<n>\d+) penalty to AC (?P<dur><dur>)")
def exposed(m, entry):
    return [{"kind": "armor_class", "change": -int(m["n"]), "expiresAt": duration(m["dur"], entry)}]


@says("starts burning", BAD, r"(?P<T><T>) starts burning")
def burning(m, entry):
    return [{"kind": "burning"}]


@says("dies", BAD, r"The target dies if it is reduced to 0 Hit Points by this attack")
def dies(m, entry):
    return [{"kind": "dies_at_zero"}]


@says("body absorbed", BAD, r"Its body is then absorbed into the mouther, leaving only equipment behind")
def absorbed(m, entry):
    return [{"kind": "ignored", "why": "what becomes of a body is the caller's business"}]


@says("armor corrodes", BAD, r"Nonmagical armor worn by the target takes a -1 penalty to the AC it offers|The armor is destroyed if the penalty reduces its AC to 10"
      r"|The penalty can be removed by casting the Mending spell on the armor")
def corrodes(m, entry):
    return [{"kind": "armor_corrodes"}] if m[0].startswith("Nonmagical") else []


@says("slowing breath", BAD, r"The target can't take Reactions; its Speed is halved; and it can take either an action or a Bonus Action on its turn, not both")
def slowing(m, entry):
    return [{"kind": "slowed"}]


@says("slowing breath lasts", BAD, r"This effect lasts until the end of its next turn")
def slowing_lasts(m, entry):
    last(entry, "slowed")["expiresAt"] = {"kind": "target_next_turn_end"}


@says("weakening breath", BAD, r"The target has Disadvantage on Strength-based D20 Tests and subtracts (?P<n><dice>) from its damage rolls")
def weakened(m, entry):
    return [{"kind": "conditions", "conditions": [], "whileItLasts": [{"kind": "weakened", "damageRolls": amount(m["n"], entry)}]}]


@says("curse", BAD, r"<T> is cursed(?: (?P<dur>for \d+ hours?)| for 24 hours or until the <self> dies)?")
def curse(m, entry):
    return [{"kind": "curse", "does": [], **({"expiresAt": duration(m["dur"], entry)} if m["dur"] else {})}]


@says("cursed: rests", BAD, r"(?:Until the curse ends|While cursed), the target gains no benefit from finishing (?:Short Rests|a Short or Long Rest)")
def cursed_rests(m, entry):
    last(entry, "curse")["does"].append({"kind": "ignored", "why": "it is about rests, which are outside of the battle"})


@says("cursed: conditions", BAD, r"Until the curse ends, the target has the (?P<cs><cs>) conditions?")
def cursed_conditions(m, entry):
    node = last(entry, "curse")
    node["does"].append(conditions(words(m["cs"]), expiresAt=node.pop("expiresAt", None)))


@says("cursed: no healing", BAD, r"While cursed, the target can't regain Hit Points")
def cursed_healing(m, entry):
    last(entry, "curse")["does"].append({"kind": "no_healing"})


@says("cursed: the maximum, by the day", BAD, r"its Hit Point maximum doesn't return to normal when finishing a Long Rest|it gains no benefit from finishing a Long Rest"
      r"|its Hit Point maximum decreases by <dice> every 24 hours that elapse")
def cursed_days(m, entry):
    last(entry, "curse")["does"].append({"kind": "ignored", "why": "it is about rests and days, which are outside of the battle"})


@says("turns to dust", BAD, r"A creature dies and turns to dust if reduced to 0 Hit Points by this attack")
def dust(m, entry):
    return [{"kind": "dies_at_zero"}]


@says("rises later", BAD, r"A Humanoid (?:slain by this attack rises 24 hours later as a Zombie under the <self>'s control, unless the Humanoid is restored to life or its body is destroyed"
      r"|reduced to 0 Hit Points by this damage and then buried rises the following sunset as a Vampire Spawn under the <self>'s control)"
      r"|The <self> can have no more than twelve zombies under its control at a time")
def rises(m, entry):
    return [{"kind": "ignored", "why": "it happens hours after the battle"}]


@says("stable and paralyzed instead of dying", BAD, r"If (?:this damage reduces the target to 0 Hit Points|the target is reduced to 0 Hit Points by this attack), the target becomes Stable(?:, and it| but) has the Poisoned condition for 1 hour")
def stable(m, entry):
    return [{"kind": "if_dropped_to_zero", "effects": [{"kind": "stable"}, conditions(["poisoned"], expiresAt={"kind": "hours", "hours": 1})]}]


@says("until the web is destroyed", BAD, r"The target has the Restrained condition until the web is destroyed \(AC (?P<ac>\d+); HP (?P<hp>\d+); Vulnerability to Fire damage; Immunity to (?P<i>[\w ,]+) damage\)")
def webbed(m, entry):
    immune = [t.lower() for t in re.split(r", and |, | and ", m["i"])]
    if not set(immune) <= {t.lower() for t in TYPES}:
        raise Unparsed(m["i"])
    return [conditions(["restrained"], untilDestroyed={"armorClass": int(m["ac"]), "hitPoints": int(m["hp"]), "vulnerabilities": ["fire"], "immunities": immune})]


@says("poison that keeps hurting", BAD, r"While Poisoned, the target can't regain Hit Points and takes (?P<n><dice>) (?P<t><type>) damage at the start of each of its turns")
def festers(m, entry):
    last(entry).setdefault("whileItLasts", []).extend([{"kind": "no_healing"},
        {"kind": "damage", "amount": amount(m["n"], entry), "damageType": m["t"].lower(), "at": "target_turn_start"}])


@says("worse rolls while Deafened", BAD, r"While Deafened, the target also has Disadvantage on ability checks and attack rolls")
def deafened(m, entry):
    last(entry).setdefault("whileItLasts", []).append({"kind": "roll_modifier", "of": "ability_checks_and_attack_rolls", "mode": "disadvantage"})


@says("holy water ends it", BAD, r"Emptying a flask of Holy Water on the target ends the effect early")
def holy_water(m, entry):
    last(entry).setdefault("endsOn", []).append("holy_water")


@says("a die off its rolls", BAD, r"Until the end of its next turn, the target rolls 1d(?P<d>\d+) whenever it makes an ability check or attack roll and subtracts the number rolled from the D20 Test")
def giggles(m, entry):
    return [{"kind": "roll_modifier", "of": "ability_checks_and_attack_rolls", "minusDie": int(m["d"]), "expiresAt": {"kind": "target_next_turn_end"}}]


@says("moves away", BAD, r"The <self> then moves up to its Speed")
def moves_away(m, entry):
    return [{"kind": "ignored", "why": "places are not part of the model: the caller moves the creatures"}]


@says("drops at few Hit Points", BAD, r"If the target has 20 Hit Points or fewer, it drops to 0 Hit Points")
def drops(m, entry):
    return [{"kind": "at_most_hit_points", "hitPoints": 20, "effects": [{"kind": "drop_to_zero"}]}]


@says("damage otherwise", BAD, r"Otherwise, the target takes (?P<n><dice>) (?P<t><type>) damage")
def otherwise(m, entry):
    last(entry, "at_most_hit_points")["otherwise"] = [{"kind": "damage", "amount": amount(m["n"], entry), "damageType": m["t"].lower()}]


@says("Exhaustion", BAD, r"The target gains (?P<n>\d+) Exhaustion level")
def exhausts(m, entry):
    return [{"kind": "exhaustion", "levels": int(m["n"])}]


@says("looks older", BAD, r"While the target has any Exhaustion levels, it appears 3d10 years older")
def older(m, entry):
    return [{"kind": "ignored", "why": "how a creature looks is not part of the model"}]


@says("reads the mind", BAD, r"The sprite knows the target's emotions and alignment")
def reads_mind(m, entry):
    return [{"kind": "ignored", "why": "knowledge, senses and speech are not part of a battle of the model"}]


@says("attaches", BAD, r"the <self> attaches to (?:it|the target)")
def attaches(m, entry):
    return [{"kind": "attached"}]


# ---- a condition for the rest of the sentence

@says("if the target is small enough", BAD,
      r"If (?:the )?target is (?:an? )?(?P<size><size>) or smaller(?: creature)?(?: and the (?P<who><self>) moved (?P<feet>\d+)\+ feet straight toward it immediately before the hit)?, (?P<rest>.+)")
def small_enough(m, entry):
    inner = entry.sub(m["rest"], "hit" if entry.context == "hit" else "fail")
    node = {"kind": "if_target_size_at_most", "maxCreatureSize": m["size"].lower(), "effects": inner}
    if m["feet"]:
        node = {"kind": "if_charged", "feet": int(m["feet"]), **{k: v for k, v in node.items() if k != "kind"}}
    return [node]


@says("if the target is a creature", BAD, r"If the target is a creature, (?P<rest>its Speed decreases.+|it is cursed|its Hit Point maximum decreases by an amount equal to the damage taken)")
def a_creature(m, entry):
    return entry.sub(m["rest"], entry.context)


@says("objects burn", BAD, r"If the target is a flammable object that isn't being worn or carried, it starts burning")
def objects_burn(m, entry):
    return [{"kind": "ignored", "why": "objects are not part of the model"}]


@says("creatures burn", BAD, r"If the target is a creature or a flammable object(?: that isn't being worn or carried)?, it starts burning")
def creatures_burn(m, entry):
    return [{"kind": "burning"}]


@says("then a save", "hit", r"(?:If the target is (?P<who>a creature|a Humanoid|a non-Undead creature|a creature that isn't an Undead or elf), it is subjected to the following effect"
      r"|the target is subjected to the following effect|If the target is a (?P<whom>creature), it must make the following saving throw)")
def then_save(m, entry):
    who = m["who"] or "a creature"
    entry.then = {"a creature": {}, "a Humanoid": {"onlyTypes": ["humanoid"]}, "a non-Undead creature": {"exceptTypes": ["undead"]},
                  "a creature that isn't an Undead or elf": {"exceptTypes": ["undead"], "exceptTags": ["elf"]}}[who]
    return []


@says("lycanthropy", "fail", r"If the cursed target drops to 0 Hit Points, it instead becomes a Were\w+ under the GM's control and has 10 Hit Points")
def lycanthropy(m, entry):
    return [{"kind": "becomes_lycanthrope"}]


# ---------------------------------------------------------------- after a success, or whatever happens

@says("half damage", "success", r"Half damage(?P<only> only)?")
def half(m, entry):
    return [{"kind": "half_damage", **({"only": True} if m["only"] else {})}]


@says("immune for a day", "success", r"The target is immune to this <self>'s (?P<what>[\w' -]+?) for (?:the next )?24 hours")
def immune(m, entry):
    if m["what"] not in ("aura", "curse", re.sub(r" \([^()]*\)$", "", entry.e["name"])):
        raise Unparsed(f"immune to {m['what']}, which is not this")
    return [{"kind": "immune_to_this_source", "hours": 24}]


@says("the chain disappears", "success fail", r"The chain disappears")
def chain(m, entry):
    return [{"kind": "ignored", "why": "objects are not part of the model"}]


@says("not again this round", "either tail", r"The <self> can't take this action again until the start of its next turn")
def not_again(m, entry):
    entry.round_limit = True


@says("water does not protect", "hit either", r"Being underwater doesn't grant Resistance to this Fire damage")
def water(m, entry):
    return [{"kind": "ignored", "why": "being underwater gives nothing in the model"}]


@says("the weapon returns", "always", r"The \w+ (?:magically )?returns to the <self>'s hand(?: or hovers within 5 feet of the <self>)? immediately after a ranged attack")
def returns(m, entry):
    return [{"kind": "ignored", "why": "objects are not part of the model"}]


@says("gains memories", "either", r"The <self> gains the target's memories if the target is a Humanoid and is reduced to 0 Hit Points by this action")
def memories(m, entry):
    return [{"kind": "ignored", "why": "knowledge, senses and speech are not part of a battle of the model"}]


# ---------------------------------------------------------------- in front of a save

@says("hurls something", "intro", r"The <self> hurls a boulder at a point it can see within (?P<n>\d+) feet")
def hurls(m, entry):
    entry.point = {"withinFeet": int(m["n"])}


@says("conjures a chain", "intro", r"The <self> conjures a fiery chain to bind a creature")
def conjures(m, entry):
    return [{"kind": "ignored", "why": "objects are not part of the model"}]


@says("teleports first", "intro", r"The <self> teleports up to (?P<n>\d+) feet to an unoccupied space it can see")
def teleports_first(m, entry):
    return [{"kind": "movement", "mode": "teleport", "feet": int(m["n"])}]


@says("tramples", "intro", r"The <self> moves up to its Speed without provoking Opportunity Attacks and can move through the spaces of Medium or smaller creatures")
def tramples(m, entry):
    return [{"kind": "movement", "mode": "walk", "feet": "Speed"}]


@says("each creature on its way", "intro", r"Each creature whose space the <self> enters is targeted once by the following effect")
def on_its_way(m, entry):
    entry.whom = {"count": "each", "area": {"kind": "spaces_entered"}}


@says("leaps onto somebody", "intro", r"The <self> spends (?P<cost>\d+) feet of movement to jump to a space within (?P<n>\d+) feet that contains one or more Large or smaller creatures")
def leaps_onto(m, entry):
    return [{"kind": "movement", "mode": "jump", "feet": int(m["n"]), "costFeet": int(m["cost"])}]


@says("sees itself", "targets", r"If the <self> sees its reflection in the Cone, the <self> must make this save")
def reflection(m, entry):
    return [{"kind": "ignored", "why": "the caller names the creatures in an area, the creature itself among them"}]


# ---------------------------------------------------------------- entries that are neither an attack nor a save

COUNT = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6}
NAMES = r"<name>(?:(?:, <name>)*,? or <name>)?"
MACROS["names"] = NAMES
MACROS["spell"] = r"[A-Z][\w'/-]*(?: (?:[A-Z][\w'/-]*|and|or|from|of|the|without|with))*?(?: \(level \d version\))?"
MACROS["count"] = "(?:" + "|".join(COUNT) + ")"


def ordinals(text, entry):
    return [entry.ordinal(n) for n in re.split(r", or |, | or | and (?=[A-Z])", text)]


def spell(text, entry):
    m = re.fullmatch(r"(.+?)(?: \(level (\d) version\))?", text)
    found = {"spellId": entry.spell_id(m[1])}
    if m[2]:
        found["castAtLevel"] = int(m[2])
    return found


@says("so many attacks", "multi", r"(?:The <self> |it )?(?:makes )?(?P<n><count>) (?P<names><names>) attacks?")
def attacks(m, entry):
    return [{"kind": "attacks", "count": COUNT[m["n"]], "ordinals": ordinals(m["names"], entry)}]


@says("so many attacks in any combination", "multi", r"(?:The <self> makes )?(?P<n><count>) (?:other )?attacks, using (?P<names><names>|<name> and <name>) in any combination")
def combination(m, entry):
    return [{"kind": "attacks", "count": COUNT[m["n"]], "ordinals": ordinals(m["names"], entry)}]


@says("and uses", "multi", r"(?:The <self> |it )?(?P<how>uses|can use) (?:either )?(?P<names><names>)(?P<twice> twice)?(?: if available)?")
def uses(m, entry):
    node = {"kind": "use", "ordinals": ordinals(m["names"], entry), **({"optional": True} if m["how"] == "can use" else {})}
    return [node] * (2 if m["twice"] else 1)


@says("and may cast", "multi", r"it can use Spellcasting to cast (?P<s><spell>)")
def may_cast(m, entry):
    return [{"kind": "use", "spells": [spell(m["s"], entry)], "optional": True}]


@says("or other attacks", "multi", r"or (?:it makes (?P<n><count>) (?P<names><names>) attacks|uses (?P<use><name>) twice)(?P<when> if it used Hasten this turn)?")
def other_attacks(m, entry):
    first = {"kind": "use", "count": 2, "ordinals": [entry.ordinal(m["use"])]} if m["use"] else {
        "kind": "attacks", "count": COUNT[m["n"]], "ordinals": ordinals(m["names"], entry)}
    return [{"kind": "alternative", **({"when": m["when"].strip()} if m["when"] else {}), "of": first}]


@says("three attacks or a use twice", "multi", r"The <self> makes (?P<n><count>) (?P<names><names>) attacks or uses (?P<use><name>) twice")
def attacks_or_use(m, entry):
    return [{"kind": "attacks", "count": COUNT[m["n"]], "ordinals": ordinals(m["names"], entry)},
            {"kind": "alternative", "of": {"kind": "use", "count": 2, "ordinals": [entry.ordinal(m["use"])]}}]


@says("may replace an attack", "multi", r"It can replace (?:(?P<n>one|two) attacks?|(?P<any>any) attack|the (?P<that><name>) attack) with (?P<what>.+)")
def replaces(m, entry):
    options = []
    choices = re.fullmatch(r"a use of \(A\) (.+) or \(B\) (.+)", m["what"])
    for part in choices.groups() if choices else [m["what"]]:
        part = part if choices or not part.startswith("a use of ") else part[len("a use of "):]
        cast = re.fullmatch(expand(r"Spellcasting to cast (<spell>)", entry.macros), part)
        attack = re.fullmatch(expand(r"a (<name>) attack", entry.macros), part)
        use = re.fullmatch(expand(r"(<name>)(?: if available)?", entry.macros), part)
        if cast:
            options.append({"spell": spell(cast[1], entry)})
        elif attack or use:
            options.append({"ordinal": entry.ordinal((attack or use)[1])})
        else:
            raise Unparsed(part)
    node = {"kind": "replace", "attacks": "any" if m["any"] else COUNT[m["n"] or "one"], "with": options}
    if m["that"]:
        node["attack"] = entry.ordinal(m["that"])
    return [node]


@says("makes one attack", "act", r"(?:The <self> |it )makes one (?P<names><names>) attack")
def one_attack(m, entry):
    return [{"kind": "make_attack", "ordinals": ordinals(m["names"], entry)}]


@says("uses another action", "act", r"The <self> uses (?P<name><name>)")
def use(m, entry):
    return [{"kind": "use_action", "ordinal": entry.ordinal(m["name"])}]


@says("uses Spellcasting", "act", r"The <self> uses Spellcasting to cast (?P<s><spell>)(?P<me> on itself)?")
def cast(m, entry):
    return [{"kind": "cast", "spells": [spell(m["s"], entry)], **({"onSelf": True} if m["me"] else {})}]


@says("casts with numbers of its own", "act", r"The <self> casts (?:the )?(?P<s><spell>)(?: spell)?(?P<me> on itself)?, requiring no (?P<c>spell|Material) components "
      r"and using (?:(?P<a><ability>) as the spell-?casting ability(?: \(spell save DC (?P<dc>\d+)\))?|the same spellcasting ability as Spellcasting)")
def cast_with(m, entry):
    node = {"kind": "cast", "spells": [spell(m["s"], entry)], "noComponents": m["c"].lower(), **({"ability": ABILITIES[m["a"]]} if m["a"] else {})}
    if m["dc"]:
        entry.spell_dc(int(m["dc"]), ABILITIES[m["a"]])
        node["spellSaveDc"] = int(m["dc"])
    if m["me"]:
        node["onSelf"] = True
    return [node]


@says("casts as Spellcasting does", "act", r"The <self> casts (?:the )?(?P<l><spell>(?:, <spell>)*(?:,? or <spell>)?)(?: spell)?(?P<r> in response to the spell's trigger)?, using the same spellcasting ability as Spellcasting")
def cast_same(m, entry):
    return [{"kind": "cast", "spells": [spell(s, entry) for s in re.split(r", or |, | or ", m["l"])], **({"asReaction": True} if m["r"] else {})}]


MOVES = "|".join([
    r"The <self> teleports up to \d+ feet to an unoccupied space it can see",
    r"The <self> teleports itself or a willing demon within 10 feet of itself up to \d+ feet to an unoccupied space the <self> can see",
    r"The <self> can teleport up to \d+ feet to an unoccupied space it can see",
    r"(?:The <self>|While underwater, the <self>) (?:moves|swims) up to (?:half )?its (?:\w+ )?Speed(?: or Burrow Speed)?(?: without provoking Opportunity Attacks| straight toward an enemy it can (?:see|sense))?",
    r"it can fly up to half its Fly Speed",
    r"The <self> pulls each creature Grappled by it up to \d+ feet straight toward it",
    r"The <self> pulls one creature within \d+ feet of itself that is Restrained by its Web Strand up to \d+ feet straight toward itself",
    r"If within 5 feet of a Large or bigger tree, the <self> teleports to an unoccupied space within 5 feet of a second Large or bigger tree that is within 60 feet of the previous tree",
])


@says("moves", "act", MOVES)
def moves(m, entry):
    return [{"kind": "movement", "says": m[0]}]


@says("jumps", "act", r"The <self> jumps up to (?P<n>\d+) feet by spending (?P<cost>\d+) feet of movement")
def jumps(m, entry):
    return [{"kind": "movement", "says": m[0], "costFeet": int(m["cost"])}]


@says("takes a standard action", "act", r"The <self> takes the (?P<l>(?:Dash|Disengage|Hide)(?:, (?:Dash|Disengage|Hide))*,? (?P<or>or|and) (?:Dash|Disengage|Hide)) actions?")
def takes(m, entry):
    return [{"kind": "standard_actions", "actions": [a.lower() for a in re.findall("Dash|Disengage|Hide", m["l"])], "all": m["or"] == "and"}]


@says("hides in the dark", "act", r"While in Dim Light or Darkness, the <self> takes the Hide action")
def hides(m, entry):
    return [{"kind": "standard_actions", "actions": ["hide"], "all": False}]


@says("sheds light", "act", r"The <self> sets itself ablaze or extinguishes its flames|While ablaze, the <self> sheds Bright Light in a \d+-foot radius")
@says("sheds light", "act", r"Dim Light for an additional \d+ feet")
def sheds(m, entry):
    return [{"kind": "ignored", "why": "light and sight are caller facts"}]


@says("after damage to somebody Bloodied", "act", r"Immediately after dealing damage to a creature that (?:was|is) already Bloodied, the <self> (?:can move|moves) up to half its Speed")
def rampage(m, entry):
    return [{"kind": "only_after", "event": "source_damaged_a_bloodied_creature"}]


@says("hit by a melee attack", "trigger", r"The <self> is hit by a melee attack roll while holding a weapon")
def melee_hit(m, entry):
    return [{"kind": "hit_by_attack_roll", "melee": True, "whileHoldingWeapon": True}]


@says("somebody starts its turn near", "trigger", r"A creature the <self> can see starts its turn within (?P<n>\d+) feet of the <self> and can see the <self>")
def turn_near(m, entry):
    return [{"kind": "creature_starts_turn", "withinFeet": int(m["n"]), "seesSource": True}]


@says("hit by a ranged attack", "trigger", r"The <self> is hit by a ranged attack roll and takes (?P<a><type>), (?P<b><type>), or (?P<c><type>) damage from it")
def ranged_hit(m, entry):
    return [{"kind": "hit_by_attack_roll", "ranged": True, "damageTypes": [m[k].lower() for k in "abc"]}]


@says("somebody rolls", "trigger", r"The <self> or another creature within (?P<n>\d+) feet makes an ability check or a saving throw")
def somebody_rolls(m, entry):
    return [{"kind": "makes_ability_check_or_saving_throw", "withinFeet": int(m["n"])}]


@says("adds to the roll", "response", r"The <self> adds (?P<n>\d+) to the roll")
def adds(m, entry):
    return [{"kind": "add_to_roll", "amount": int(m["n"])}]


@says("less damage, or none and back", "response", r"The <self> reduces the damage it takes from the attack by (?P<n><dice>), and if that damage is reduced to 0, the <self> can redirect some of the attack's force")
def deflects(m, entry):
    entry.redirects = True
    return [{"kind": "reduce_damage", "amount": amount(m["n"], entry)}]


@says("parries", "response", r"The <self> adds (?P<n>\d+) to its AC against that attack, possibly causing it to miss")
def parries(m, entry):
    return [{"kind": "ac_against_the_attack", "amount": int(m["n"])}]


@says("strikes back after a miss", "response", r"On a miss, the <self> makes one (?P<name><name>) attack against the triggering creature if within range")
def ripostes(m, entry):
    return [{"kind": "attack_if_it_missed", "ordinal": entry.ordinal(m["name"])}]


FORM = (r"an? (?:<size>(?: or <size>)? )?(?:rat|raven|spider|bat|centipede|toad|bear|boar|tiger|wolf|object|Humanoid|Giant|cloud of mist|\w+-humanoid hybrid(?: form)?)"
        r"(?: \((?:Speed )?\d+ ft\.(?:, (?:Fly|Climb|Swim) (?:Speed )?\d+ ft\.)*(?: \[hover\])?\))?")
MACROS["form"] = FORM


@says("takes another shape", "act", r"The <self> shape-shifts (?:into|to resemble) (?P<forms><form>(?:(?:, <form>)*,? or <form>)?)(?: while retaining its game statistics)?, or it returns to its true (?:humanoid |blob )?form")
def shape_shifts(m, entry):
    return [{"kind": "shape_shift", "forms": re.split(r", or (?=an? )|, (?=an? )| or (?=an? )", m["forms"])}]


@says("the same numbers in each shape", "act", r"(?:Its|Other than its size, its) game statistics(?:, other than its size,)? are the same in each form(?:, except (?:for its Speed|its Fly Speed is available only in its true form))?"
      r"|Any equipment it is wearing or carrying isn't transformed")
def same_numbers(m, entry):
    return []


@says("everybody around takes damage", "act", r"each creature within (?P<f>\d+) feet of the space it left takes (?P<n><dice>) (?P<t><type>) damage")
def around(m, entry):
    return [{"kind": "area_damage", "area": {"kind": "emanation", "radiusFeet": int(m["f"])}, "effects": [
        {"kind": "damage", "amount": amount(m["n"], entry), "damageType": m["t"].lower()}]}]


@says("war cry", "act", r"The <self> or one creature of its choice that can see or hear it gains (?P<n><dice>) Temporary Hit Points and has Advantage on attack rolls (?P<dur><dur>)")
def war_cry(m, entry):
    return [{"kind": "boon", "targets": {"count": "one", "orSelf": True}, "effects": [
        {"kind": "temporary_hit_points", "amount": amount(m["n"], entry)},
        {"kind": "roll_modifier", "of": "attack_rolls", "mode": "advantage", "expiresAt": duration(m["dur"], entry)}]}]


@says("shields somebody", "act", r"The <self> targets itself or one creature it can see within (?P<f>\d+) feet of itself")
def shields(m, entry):
    return [{"kind": "boon", "targets": {"count": "one", "orSelf": True, "withinFeet": int(m["f"])}, "effects": []}]


@says("its shield", "act", r"The target gains (?P<n><dice>) Temporary Hit Points, and its AC increases by (?P<ac>\d+) (?P<dur><dur>)")
def its_shield(m, entry):
    last(entry, "boon")["effects"] += [{"kind": "temporary_hit_points", "amount": amount(m["n"], entry)},
                                       {"kind": "armor_class", "change": int(m["ac"]), "expiresAt": duration(m["dur"], entry)}]
