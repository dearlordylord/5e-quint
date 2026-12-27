"""A stat block: a creature sheet, its attacks, its Multiattack, its saves. What it has as text only is
cut, if it is something that the creature may do. A trait always holds, so it is looked up in
`traits.json`: either it says nothing about a battle of the model, or it blocks the record."""
from core import Missing, load, maps
from kinds import skills, text_traits
from lean import int_, lst, struct, where
from prose.shapes import LIMITED, legendary_actions

TRAITS = load("traits.json")


class Monster:
    """The sheet while its parts are read."""

    def __init__(self, record, out):
        self.record, self.out = record, out
        self.attacks = []            # (name, `Weapon` term, [instructions after a hit])
        self.ordinals = {}           # ordinal of a procedure -> number of the attack
        self.multiattack = None
        self.specials = 0            # lasting effects
        self.unarmed = False
        self.auras = []
        self.contribution = {}       # what its traits do to rolls around it, besides the attacks
        self.trained = []            # (skill, bonus): one of them has been chosen
        self.immune = []             # damage types that a trait makes it immune to
        self.shielded = None         # a condition that it is immune to if it has cast Mind Blank on itself
        self.choices = []            # damage types, one of which it resists
        self.of_choice = None        # what else changes with that choice: choice -> fields of the creature
        self.traits = 0              # consequences of traits
        self.answers = 0             # consequences of hits
        self.resources = {}          # ordinal -> (term, uses)
        self.each = set()            # ordinals of "1/Day Each"
        self.pools = []              # the pools of those: (term, uses)
        self.recharges = {}          # ordinal -> mark
        self.speed, self.speeds, self.hover = 0, [], False
        self.features = []           # terms, besides its own
        self.casting = {}
        self.drains = False
        self.legendary = 0
        self.silent = False          # does it cast without a word?
        self.grips, self.number = [], 0    # the parts of the body of the attack that is being read, and its number
        self.later = []              # what can be said only when all attacks are read
        self.sheet = {}              # more fields of the creature

    def ident(self, n):
        return self.record.base + n

    def add(self, field, value):
        if field in self.contribution:
            raise Missing(f"value:two traits with {field}")
        self.contribution[field] = value

    def while_(self, field, value, *whilst):
        """A passive of its own: it counts only while the creature is like this."""
        self.out.passives.append(struct({"feature": f"⟨{self.ident(0)}⟩", "whilst": lst(whilst) if whilst else None, field: value}))

    def also(self, ordinal, field, item):
        """One more in a list of an attack."""
        weapon = self.attacks[self.ordinals[ordinal]][1]
        weapon[field] = f"{weapon[field][:-1]}, {item}]" if field in weapon else f"[{item}]"

    def word(self, name):
        return name.lower().split(" (")[0].replace("'", "").replace(",", "").replace(" ", "-")


@maps("record", "statBlock")
def stat_block(node, out):
    record = node.record
    sb = node["statBlock"]
    m = Monster(record, out)
    level = max(1, int(node["challengeRating"]))
    proficiency = 2 + (level - 1) // 4
    scores = {a: sb["abilityScores"][a] for a in ("str", "dex", "con", "int", "wis", "cha")}

    saves, printed = [], []
    for s in sb["savingThrowModifiers"]:
        plain = (scores[s["ability"]] - 10) // 2
        if s["modifier"] == plain + proficiency:
            saves.append(f".{s['ability']}")
        elif s["modifier"] != plain:
            printed.append(f"(.{s['ability']}, {int_(s['modifier'])})")

    size, sizes = sb["size"], []
    if isinstance(size, str):
        sizes = [size]
    elif size.kind == "alternatives":
        sizes = size["options"]
    else:
        raise Missing(f"sheet:size {size.kind}")
    for speed in sb["speeds"]:
        record.map("speed", speed, m)
    fields = {
        "team": ".foes", "type": f".{sb['creatureType']}", "size": f".{sizes[0]}", "level": level,
        "abilities": struct(scores), "maxHp": record.number(sb["hp"]), "hp": None,
        "armorClass": record.number(sb["ac"]["value"]),
    }
    fields["hp"] = fields["maxHp"]

    for r in sb.get("resources", []):
        if r.want("ownership", "shared", "each") == "each":
            m.each.add(r["ordinal"])
        limit = record.map("limit", r["limit"], m, r["ordinal"])
        if limit:
            m.resources[r["ordinal"]] = limit
    entries = [("actions", e) for e in sb.get("actions", [])] + [("bonusActions", e) for e in sb.get("bonusActions", [])] \
        + [("reactions", e) for e in sb.get("reactions", [])]
    # Attacks first: a Multiattack names them by their ordinals.
    order = {"attack_roll": 0, "multiattack": 2, "multiattack_with_options": 2, "attack_roll_against_the_held": 0}
    entries.sort(key=lambda e: order.get(e[1].raw.get("procedure", {}).get("kind"), 1))
    for place, e in entries:
        if e.kind == "textOnly":
            record.cut(f"{place}: {e['name']} (text only)")
            record.close(e)
        elif e.kind != "executable":
            record.fail(Missing(f"entry:{e.kind}"))
            record.close(e)
        else:
            e["procedureOrdinal"]
            refs = e["resourceRefs"]
            if refs.kind == "some" and e["procedure"].kind in ("save", "attack_roll", *LIMITED):
                refs["ordinals"]
            elif refs.kind != "none":
                record.fail(Missing(f"procedure:{e['procedure'].kind}(limited uses)"))
                record.close(e)
                continue
            record.map("procedure", e["procedure"], m, e, place)
    if not record.missing:
        for say in m.later:
            say()
    if "legendaryActions" in sb:
        legendary_actions(sb["legendaryActions"], m)
    for t in sb.get("traits", []):
        trait(t, record, m)

    lists = {
        "saveProficiencies": saves, "printedSaves": printed,
        "skills": [f"(.{skills.lean(s['skill'])}, {int_(s['modifier'])})" for s in sb.get("skillModifiers", [])],
        "resistances": listed(sb, "resistances", record, m), "vulnerabilities": listed(sb, "vulnerabilities", record, m),
        "immunities": [], "conditionImmunities": [],
    }
    if "swarm" in sb:
        sb["swarm"]["constituentSize"]
        record.ignored.setdefault("statBlock.swarm", "what it is made of only says through which openings it fits")
    if "immunities" in sb:
        im, shielded = sb["immunities"], None
        lists["immunities"] = [f".{t}" for t in im.get("damageTypes", [])]
        lists["conditionImmunities"] = [f".{c}" for c in im.get("conditions", [])]
        if "qualifiedConditions" in im:
            q = im["qualifiedConditions"]
            if len(q) == 1 and q[0]["qualifier"] == "with *Mind Blank*":
                shielded = q[0]["condition"]
            elif all(x["qualifier"] == "except from its vampire master" for x in q):
                lists["conditionImmunities"] += [f".{x['condition']}" for x in q]
                record.cut("a vampire that is its master in the same battle, who could charm it")
            else:
                record.fail(Missing("sheet:qualified condition immunity"))
            [record.close(q) for q in im["qualifiedConditions"]]
        # The spell is cast before the battle or not: a word of its own.
            m.shielded = shielded
    lists["immunities"] += m.immune
    if not m.attacks and not any(w.startswith(("amount:", "procedure:", "onHit:")) for w in record.missing):
        # All its attacks are text. It can still make an Unarmed Strike, as every creature.
        m.unarmed = True
    if record.missing:
        return

    for i, (name, weapon, _) in enumerate(m.attacks):
        out.defs.append(f"/-- Attack {i}: {name}. -/\n" + where(f"attack{i} : Weapon", weapon))
    base = m.ident(0)
    fields["weapon"] = f"Basic.unarmed {struct(scores)}" if m.unarmed else "attack0"
    if len(m.attacks) > 1:
        fields["moreAttacks"] = lst([f"attack{i}" for i in range(1, len(m.attacks))])
    fields.update({k: lst(v) for k, v in lists.items() if v})
    fields["speed"] = m.speed
    if m.speeds:
        fields["speeds"] = lst([f"(.{k}, {n})" for k, n in m.speeds])
        fields["hover"] = "true" if m.hover else None
    fields["features"] = lst([f"⟨{base}⟩", "Basic.statBlock"] + m.features)
    fields["casting"] = f"some {struct(m.casting)}" if m.casting else None
    pools = [r for o, r in m.resources.items() if o not in m.each] + m.pools
    if pools:
        fields["resources"] = lst([f"({t}, {n})" for t, n in pools])
    fields["legendaryActions"] = m.legendary or None
    fields.update(m.sheet)
    fields["diesAtZero"] = "true"
    fields["budget"] = f".fresh {max([m.speed] + [n for _, n in m.speeds])}" + (f" {m.legendary}" if m.legendary else "")
    out.defs.append(f"/-- {record.raw['name']}, SRD {record.section} -/\n" + where("creature : Creature", fields))
    out.defs.append("example : creature.WF := by decide")
    if m.multiattack or m.contribution or m.auras:
        out.passives.append(struct({"feature": f"⟨{base}⟩", "contribution": struct(m.contribution) if m.contribution else None,
                                    "auras": lst(m.auras) if m.auras else None, "multiattack": m.multiattack}))
    if not m.choices:
        out.grants.append((f"srd-{record.word}", "become creature"))
    for choice in m.choices:
        out.grants.append((f"srd-{record.word}/{choice}", f"become {{ creature with resistances := .{choice} :: creature.resistances{', ' + m.of_choice(choice) if m.of_choice else ''} }}"))
    for skill, bonus in m.trained:
        # The GM has chosen the skill. The plain word is not offered, because it would leave the trait out.
        out.grants.append((f"srd-{record.word}/{skill.replace('_', '-')}", f"become {{ creature with skills := (.{skills.lean(skill)}, {int_(bonus)}) :: creature.skills, "
                           f"features := ⟨{base + 60 + list(skills.ABILITY).index(skill)}⟩ :: creature.features }}"))
    if m.trained:
        out.passives += [struct({"feature": f"⟨{base + 60 + k}⟩", "checks": f"[{{ skills := [.{skills.lean(x)}], modes := {{ adv := 1 }} }}]"})
                         for k, x in enumerate(skills.ABILITY)]
        out.grants.remove((f"srd-{record.word}", "become creature"))
    if m.shielded:
        out.grants.append((f"srd-{record.word}/mind-blank", f"become {{ creature with conditionImmunities := .{m.shielded} :: creature.conditionImmunities }}"))
    for other in sizes[1:]:
        out.grants.append((f"srd-{record.word}/{other}", f"become {{ creature with size := .{other} }}"))

    out.sheet = {
        "content": f"srd-{record.word}", "monster": record.id.removeprefix("stat_block_"),
        "level": level, "abilities": list(scores.values()),
        "saveModifiers": {s["ability"]: s["modifier"] for s in record.raw["statBlock"]["savingThrowModifiers"]},
        "maxHp": record.raw["statBlock"]["hp"]["value"],
        "attacks": {m.word(n): i for i, (n, _, _) in enumerate(m.attacks)},
        "uses": {},
    }
    for e in record.raw["statBlock"].get("actions", []):
        if e.get("procedure", {}).get("kind") == "spellcasting" and "spellSaveDc" in e["procedure"]:
            out.sheet["spellSaveDc"] = e["procedure"]["spellSaveDc"]["dc"]


def listed(sb, key, record, m=None):
    if key not in sb:
        return []
    if m and key == "resistances" and sb[key].kind == "choose_one_from":
        # The GM has chosen: a word for each. Without one the resistance is missing, so the plain word is not offered.
        m.choices = sb[key]["options"]
        return []
    if m and sb[key].kind == "qualified":
        # Rakshasa. The spell has an effect for each way to write it: the generated one, and the hand-written one.
        if sb[key]["qualifier"] != "from weapons wielded by creatures under the effect of a *Bless* spell":
            raise Missing(f"sheet:{key} qualified", sb[key]["qualifier"])
        blessed = [f"(.{t}, [.bears ⟨{k}⟩])" for t in sb[key]["damageTypes"] for k in (record.ids["bless"][0], 30)]
        m.while_("weakTo", lst(blessed))
        return []
    if sb[key].kind != "fixed":
        record.fail(Missing(f"sheet:{key} {sb[key].kind}"))
        record.close(sb[key])
        return []
    return [f".{t}" for t in sb[key]["damageTypes"]]


def trait(t, record, m):
    name = t["name"]
    if "effect" in t:
        t["description"]
        record.map("trait", t["effect"], m)
        return
    if text_traits.read(name, t.raw["description"], m):
        t["description"]
        return
    known = TRAITS.get(name.split(" (")[0])
    if known is None:
        record.fail(Missing(f"trait:{name}", t["description"][:160]))
        return
    t["description"]
    if "contribution" in known:
        # A trait that is text in the record. `srd` quotes the sentence that the data stands for.
        if known["srd"] not in t["description"]:
            raise Missing(f"trait:{name}(other words)", t["description"])
        for field, value in known["contribution"].items():
            m.add(field, value)
        if "cut" not in known:
            return
    if known.get("cut"):
        record.cut(f"trait {name}: {known['cut']}")
    else:
        record.ignored.setdefault(f"trait:{name}", known["ignore"])
