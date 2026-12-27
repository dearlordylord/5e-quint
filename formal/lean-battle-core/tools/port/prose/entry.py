"""One entry: its segments, whom a save is about, the numbers that have to fit, and the procedure that comes out."""
import collections
import re

from prose import text as prose
from prose.grammar import ABILITIES, CONDITIONS, CREATURE_TYPES, SIZES, Ambiguous, Mismatch, Unparsed, read, spell

# How the prose calls a creature, where that is no part of its name and not its type.
CALLED = {"will_o_wisp": "wisp", "warhorse": "horse"}

CONTEXT = {"Hit": "hit", "Hit or Miss": "always", "Failure": "fail", "First Failure": "first", "Second Failure": "second",
           "Success": "success", "Failure or Success": "either"}


def self_names(raw):
    """The words that may stand for the creature: any run of words of its name, its type, its tags."""
    name = re.sub(r" \(.*\)", "", raw["name"].lower().replace("\u2019", "'"))
    parts = re.split(r"[ ]", name)
    runs = {" ".join(parts[i:j]) for i in range(len(parts)) for j in range(i + 1, len(parts) + 1)}
    runs |= {p for w in parts for p in w.split("-")} | {raw["statBlock"]["creatureType"]}
    if raw["statBlock"]["creatureType"] == "fiend":
        runs.add("devil")
    word = CALLED.get(raw["id"].removeprefix("stat_block_"))
    if word:
        runs.add(word)
    if raw["statBlock"]["creatureType"] == "dragon" or "dragon" in name:
        runs.add("dragon")
    return "(?:" + "|".join(re.escape(r) for r in sorted(runs - {"of", "the", "a"}, key=lambda r: (-len(r), r))) + ")"


class Entry:
    def __init__(self, raw, section, e, names, check_source=True):
        self.raw, self.section, self.e = raw, section, e
        self.check_source = check_source       # not for a text that was changed on purpose
        self.spells, self.weapons = names["spell"], names["weapon"]
        self.sb = raw["statBlock"]
        self.used, self.checks, self.notes = [], collections.Counter(), []
        self.here, self.context = [], None
        self.round_limit = self.staged = False
        self.then = self.point = self.whom = None
        self.redirects = False
        self.names = {}
        for x in self.sb.get("actions", []):
            self.names[prose.bare(prose.plain(x.get("name") or x["procedure"]["name"]))] = x["procedureOrdinal"]
        alternatives = "|".join(re.escape(n) for n in sorted(self.names, key=lambda n: (-len(n), n)))
        self.macros = (("self", self_names(raw)), ("name", f"(?:{alternatives or '(?!)'})"))

    # ---- what the patterns ask for

    def checked(self, what):
        self.checks[what] += 1

    def ordinal(self, name):
        return self.names[name]

    def spell_id(self, name):
        if name not in self.spells:
            raise Unparsed(f"no spell is called {name}")
        return self.spells[name]

    def sub(self, text, context):
        """The nodes of a part of a sentence."""
        outer, self.here = self.here, []
        read(text, context, self)
        inner, self.here = self.here, outer
        return inner

    # ---- numbers

    def mod(self, ability):
        return (self.sb["abilityScores"][ability] - 10) // 2

    @property
    def proficiency(self):
        return 2 + (max(1, int(-(-self.raw["challengeRating"] // 1))) - 1) // 4

    def dc(self, n, what, abilities):
        """The DC is 8 + Proficiency Bonus + a modifier. The prose does not say which, so any will do. One that nothing gives is noted: the
        number is the one of the SRD (`source`), so it stands."""
        if any(8 + self.proficiency + self.mod(a) == n for a in abilities):
            self.checked(what)
        else:
            self.notes.append(f"{what} {n} is 8 + {self.proficiency} + none of the modifiers {[self.mod(a) for a in abilities]}")

    def escape_dc(self, n):
        """Not 8 + Proficiency Bonus + modifier, as for a player character's grapple, but 10 + modifier in all stat blocks but one."""
        if any(10 + self.mod(a) == n for a in ("str", "dex")):
            self.checked("escape DC")
        else:
            self.notes.append(f"escape DC {n} is not 10 + {self.mod('str')} (Strength) or {self.mod('dex')} (Dexterity)")

    def spell_dc(self, n, ability):
        if 8 + self.proficiency + self.mod(ability) != n:
            raise Mismatch(f"spell save DC {n} is not 8 + {self.proficiency} + {self.mod(ability)}")
        self.checked("spell save DC")

    def attack_ability(self, bonus, damage, kind):
        """Whose modifier it is: the one that gives the bonus, and the fixed part of the damage. If several do, the numbers are the same."""
        fits = [a for a in ABILITIES.values() if self.mod(a) + self.proficiency == bonus]
        first = damage[0]["amount"] if damage else {}
        flat = first.get("expr", {}).get("flat")
        if flat is None and damage and "expr" not in first:
            flat = first["static"] - 1 if first["static"] != 1 else None    # `1 damage` is a minimum
        both = [a for a in fits if flat is None or self.mod(a) == flat]
        if not both:
            raise Mismatch(f"attack bonus {bonus:+} and {flat} on the damage: Proficiency Bonus {self.proficiency}, modifiers "
                           f"{ {a: self.mod(a) for a in ABILITIES.values()} }")
        self.checked("attack bonus")
        usual = ["dex", "str"] if kind == "ranged" else ["str", "dex"]
        body = [a for a in usual if a in both]
        mind = [a for a in ("int", "wis", "cha") if a in both]
        weapon = prose.bare(prose.plain(self.e["name"])) in self.weapons
        if len(both) > 1 and (not body or mind and kind != "melee" and not weapon):
            # A ray or a weapon? The numbers do not tell. A weapon and anything that is only melee is an attack with the body (SRD "Making an Attack").
            raise Ambiguous(f"the attack may be made with any of {both}")
        return (body or both)[0]

    # ---- the heading

    def limits(self):
        """The heading has to say what `resourceRefs` says, and what a mapper has to know is a field of the procedure."""
        source = prose.source(self.raw) if self.check_source else None
        name = prose.plain(self.e["name"])
        printed = name
        if source is not None:
            printed = next((k for k in source if prose.bare(k) == prose.bare(name)), None)
            if printed is None or source[printed].replace(" ", "").replace("-", "") != \
                    prose.plain(self.e["description"]).replace(" ", "").replace("-", ""):
                if printed and prose.plain(self.e["description"]).startswith(source[printed][:200]):
                    raise Unparsed("the entry goes on in a list")
                raise Mismatch("the text is not that of the SRD")
            self.checked("source")
        limits = {r["ordinal"]: r["limit"] for r in self.sb.get("resources", [])}
        have = [limits[o] for o in self.e["resourceRefs"].get("ordinals", [])]
        want, fields = [], {}
        for part in filter(None, prose.heading(printed).split("; ")):
            if m := re.fullmatch(r"Recharge (\d)(?:\u20136)?", part):
                want.append({"kind": "recharge", "minimumRoll": int(m[1])})
            elif m := re.fullmatch(r"(\d)/Day", part):
                want.append({"kind": "daily", "uses": int(m[1])})
            elif m := re.fullmatch(r"(.+) Form Only", part):
                fields["onlyInForm"] = m[1]
            elif m := re.fullmatch(r"Requires (.+)", part):
                fields["requiresObject"] = m[1]
            else:
                raise Unparsed(f"heading ({part})")
        if prose.bare(name) == "Spellcasting" and not want:
            return fields                                  # the uses are those of a line of the list
        if want != have:
            raise Mismatch(f"the heading says {want}, resourceRefs {have}")
        if want:
            self.checked("limited uses")
        return fields

    # ---- the whole

    def segment(self, content, context):
        self.here, self.context = [], context
        for s in prose.sentences(content):
            read(s, context, self)
        return self.here

    def procedure(self):
        fields = self.limits()
        text = prose.plain(self.e["description"])
        segs = prose.segments(text)
        labels = [s[0] for s in segs]
        if "attack" in labels:
            out = self.attack(segs)
        elif labels[0] == "Trigger":
            out = self.reaction(segs)
        elif "save" in labels:
            out = self.save(segs)
        elif prose.bare(prose.plain(self.e["name"])) == "Multiattack":
            out = self.multiattack(text)
        elif prose.bare(prose.plain(self.e["name"])) == "Spellcasting":
            out = self.spell_list(text)
        else:
            out = self.act(text)
        if self.round_limit:
            out["oncePerRound"] = True
        out["name"] = self.e["name"]
        return {**out, **fields}

    def attack(self, segs):
        if [s[0] for s in segs[:2]] != ["attack", "Hit"]:
            raise Unparsed(f"segments {[s[0] for s in segs]}")
        m = re.fullmatch(r"([+-]\d+)(?: to hit)?(?: \(with (Advantage [^()]+)\))?, (?:reach (\d+) (?:ft\.|feet\.?))?(?: or )?(?:range (\d+)(?:/(\d+))? (?:ft\.|feet\.?))?", segs[0][2])
        kind = segs[0][1].lower().replace(" ", "_")
        if not m or (m[3] is not None) != (kind != "ranged") or (m[4] is not None) != (kind != "melee"):
            raise Unparsed(segs[0][2])
        self.used.append("attack roll")
        out = {"kind": "attack_roll", "attackType": kind, "attackBonus": {"kind": "literal", "value": int(m[1])}}
        if m[3]:
            out["reachFeet"] = int(m[3])
        if m[4]:
            out["rangeFeet"] = {"normal": int(m[4]), "long": int(m[5] or m[4])}
        if m[2]:
            out["advantageWhen"] = self.advantage(m[2])
        hits = self.segment(segs[1][2], "hit")
        damage = [h for h in hits if h["kind"] in ("damage", "damage_unless")]
        # A blow without damage has nothing to check the ability against but the bonus.
        out["attackAbility"] = self.attack_ability(int(m[1]), damage, kind)
        rest = segs[2:]
        if self.then is not None:
            if not rest or rest[0][0] != "save":
                raise Unparsed("a save was announced")
            until = next((i for i, s in enumerate(rest) if s[0] == "Hit or Miss"), len(rest))
            hits.append({"kind": "save", **self.then, **self.gate(rest[:until])})
            rest = rest[until:]
        for label, _, content in rest:
            if label != "Hit or Miss":
                raise Unparsed(f"{label}: {content}")
            hits = hits + self.segment(content, "always")
        out["onHit"] = [plainer(h) for h in hits]
        return out

    def advantage(self, words):
        for regex, node in ((r"Advantage if the target is Grappled by the <self>", {"kind": "target_grappled_by_source"}),
                            (r"Advantage if the target doesn't have all its Hit Points", {"kind": "target_hurt"}),
                            (r"Advantage during the first round of each combat", {"kind": "first_round"})):
            if re.fullmatch(regex.replace("<self>", dict(self.macros)["self"]), words):
                self.used.append("attack roll with Advantage")
                return node
        raise Unparsed(words)

    def gate(self, segs):
        """A save and what follows it."""
        label, ability, head = segs[0]
        m = re.match(r"DC (\d+)(?:, |\.?$)", head)
        if label != "save" or not m:
            raise Unparsed(head)
        out = {"ability": ABILITIES[ability], "dc": {"kind": "fixed", "dc": int(m[1])}}
        self.dc(int(m[1]), "save DC", ABILITIES.values())
        first, *more = prose.sentences(head[m.end():]) or [""]
        if first:
            out["targets"] = self.targets(first.removesuffix("."))
        notes = []
        for s in more:
            self.here, self.context = notes, "targets"
            read(s, "targets", self)
        said = {}
        for label, _, content in segs[1:]:
            if label not in CONTEXT or label in said:
                raise Unparsed(f"{label}: {content}")
            said[label] = self.segment(content, CONTEXT[label])
        fail = said.get("Failure", said.get("First Failure"))
        if fail is None or ("Second Failure" in said) != self.staged or ("First Failure" in said and not self.staged):
            raise Unparsed(f"segments {[s[0] for s in segs]}")
        out["onFail"] = [plainer(n) for n in fail]
        if "Second Failure" in said:
            out["onSecondFail"] = said["Second Failure"]
        success = said.get("Success", [])
        half = [n for n in success if n["kind"] == "half_damage"]
        others = [n for n in out["onFail"] if n["kind"] not in ("damage", "ignored")]
        if half and not half[0].get("only") and others:
            self.notes.append("`Half damage.` without `only`, and a failure does more than damage")
        out["onSuccess"] = success or [{"kind": "none"}]
        if said.get("Failure or Success"):
            out["inAnyCase"] = said["Failure or Success"]
        if notes:
            out["aside"] = notes
        self.used.append("saving throw")
        return out

    def targets(self, text):
        """`one Large or smaller creature the behir can see within 5 feet`. Every word has to be consumed."""
        if text == "the triggering creature":
            self.used.append("targets of a save")
            return {"count": "one", "triggering": True}
        sizes, conds = "|".join(SIZES), "|".join(CONDITIONS)
        types = "|".join(CREATURE_TYPES)
        m = re.match(rf"(one|each) (?:({sizes}) or smaller )?(?:({conds}) )?(creature|enemy|{types})(?: and ({types}))?(?: and each object that isn't being worn or carried)?", text)
        if not m:
            raise Unparsed(text)
        out = {"count": m[1]}
        if m[2]:
            out["maxCreatureSize"] = m[2].lower()
        if m[3]:
            out["anyCondition"] = [m[3].lower()]
        if m[4] == "enemy":
            out["enemies"] = True
        elif m[4] != "creature":
            out["onlyTypes"] = [t.lower() for t in (m[4], m[5]) if t]
        self_ = dict(self.macros)["self"]
        areas = [
            (r" in a (\d+)-foot Cone", lambda a: {"kind": "cone", "lengthFeet": int(a[1])}),
            (r" in an? (\d+)-foot-long, (\d+)-foot-wide Line", lambda a: {"kind": "line", "lengthFeet": int(a[1]), "widthFeet": int(a[2])}),
            (rf" in a (\d+)-foot Emanation originating from the {self_}(?: at its destination space| while it is underwater)?", lambda a: {"kind": "emanation", "radiusFeet": int(a[1])}),
            (rf" in a (\d+)-foot-radius Sphere centered on a point (?:the {self_} can see )?within (\d+) feet",
             lambda a: {"kind": "sphere", "radiusFeet": int(a[1]), "withinFeet": int(a[2])}),
            (r" in a (\d+)-foot-radius Sphere centered on that point", lambda a: {"kind": "sphere", "radiusFeet": int(a[1]), "withinFeet": self.point["withinFeet"]}),
            (rf" in a (\d+)-foot-radius, (\d+)-foot-high Cylinder originating from a point the {self_} can see within (\d+) feet",
             lambda a: {"kind": "cylinder", "radiusFeet": int(a[1]), "heightFeet": int(a[2]), "withinFeet": int(a[3])}),
            (rf" in the {self_}'s destination space", lambda a: {"kind": "destination_space"}),
            (rf" in the {self_}'s space", lambda a: {"kind": "own_space"}),
        ]
        rest = [
            (rf" the {self_} can see|^ that the {self_} can see$", {"visible": True}),
            (rf" (?:that is )?({conds}) (?:or ({conds}) )?by the {self_}(?: \([^()]*\))?", None),
            (rf" that has the ({conds}) condition", None),
            (r" within (\d+) feet", None),
            (rf" that can see the {self_}", {"seesSource": True}),
            (r"(?: and| that) isn't an Undead", {"exceptTypes": ["undead"]}),
            (r" \(demons succeed automatically\)", {"succeedingTags": ["demon"]}),
            (r" \(Celestials, Fiends, and Undead automatically fail the save\)", {"failingTypes": ["celestial", "fiend", "undead"]}),
            (r" that is willing or that has the Grappled, Incapacitated, or Restrained condition", {"willing": True, "anyCondition": ["grappled", "incapacitated", "restrained"]}),
            (r" that isn't currently affected by this breath", {"unlessAffected": True}),
        ]
        at = m.end()
        while at < len(text):
            left = text[at:]
            for regex, make in areas:
                if a := re.match(regex, left):
                    if "area" in out:
                        raise Unparsed(text)
                    out["area"] = make(a)
                    break
            else:
                for regex, fields in rest:
                    if a := re.match(regex, left):
                        if fields is None:
                            if a[0].startswith(" within"):
                                fields = {"withinFeet": int(a[1])}
                            elif " by the " in a[0]:
                                if "(" in a[0]:
                                    raise Unparsed(a[0].strip())
                                fields = {"heldBySource": [c.lower() for c in a.groups() if c]}
                            else:
                                fields = {"anyCondition": [a[1].lower()]}
                        if set(fields) & set(out):
                            raise Unparsed(text)
                        out.update(fields)
                        break
                else:
                    raise Unparsed(f"targets: {left.strip()}")
            at += a.end()
        self.used.append("targets of a save")
        return out

    def save(self, segs):
        intro = []
        if segs[0][0] == "intro":
            intro = self.segment(segs[0][2], "intro")
            segs = segs[1:]
        gate = self.gate(segs)
        if self.whom and "targets" not in gate:
            gate["targets"] = self.whom
        if "targets" not in gate:
            raise Unparsed("a save without targets")
        targets = gate["targets"]
        simple = [n["kind"] for n in gate["onFail"]] == ["damage"] and set(targets) == {"count", "area"} and targets["count"] == "each"
        if simple and targets["area"]["kind"] in ("cone", "line", "emanation", "sphere") and len(gate["onSuccess"]) == 1 \
                and gate["onSuccess"][0]["kind"] in ("half_damage", "none") and not intro and not set(gate) & {"inAnyCase", "aside"}:
            # The form that the production content has.
            return {"kind": "save", "ability": gate["ability"], "dc": gate["dc"], "area": targets["area"],
                    "onFail": gate["onFail"][0], "onSuccess": gate["onSuccess"][0]}
        out = {"kind": "save_with_effects", **gate}
        if intro:
            out["first"] = intro
        return out

    def multiattack(self, text):
        nodes = self.segment(text, "multi")
        attacks = [{"count": {"kind": "literal", "value": n["count"]}, **(
            {"procedureOrdinals": n["ordinals"]} if len(n["ordinals"]) > 1 else {"procedureOrdinal": n["ordinals"][0]})}
            for n in nodes if n["kind"] == "attacks"]
        out = {"kind": "multiattack", "dispatches": attacks}
        for kind, field in (("use", "uses"), ("replace", "replacements"), ("alternative", "alternatives")):
            found = [{k: v for k, v in n.items() if k != "kind"} for n in nodes if n["kind"] == kind]
            if found:
                out["kind"], out[field] = "multiattack_with_options", found
        return out

    def spell_list(self, text):
        """`At Will: …`, `2/Day Each: …`, `1/Day: …`."""
        m = re.fullmatch(rf"The {dict(self.macros)['self']} casts one of the following spells,(?: requiring no (spell|Material|Somatic or Material) components and)? using "
                         rf"({'|'.join(ABILITIES)}) as (?:the )?spellcasting ability(?: \((?:spell save DC (\d+))?(?:, )?(?:([+]\d+) to hit with spell attacks)?\))?"
                         r": (At Will: .+|\d/Day.+)", text)
        if not m:
            raise Unparsed(text)
        self.used.append("list of spells")
        out = {"kind": "spellcasting", "ability": ABILITIES[m[2]], "groups": []}
        if m[1]:
            out["components"] = {"m": False, "s": m[1] == "Material", "v": m[1] != "spell"}
        if m[3]:
            self.spell_dc(int(m[3]), out["ability"])
            out["spellSaveDc"] = {"kind": "fixed", "dc": int(m[3])}
        if m[4]:
            if int(m[4]) != self.proficiency + self.mod(out["ability"]):
                raise Mismatch(f"{m[4]} to hit is not {self.proficiency} + {self.mod(out['ability'])}")
            out["spellAttackBonus"] = {"kind": "literal", "value": int(m[4])}
        lines = re.split(r"(?:^| )(At Will|\d/Day(?: Each)?): ", m[5])
        for head, names in zip(lines[1::2], lines[2::2]):
            spells = [spell(s, self) for s in re.split(r", (?![^()]*\))", names)]
            if head == "At Will":
                out["groups"].append({"kind": "at_will", "resourceRefs": {"kind": "none"}, "spells": spells})
                continue
            wanted = [r["ordinal"] for r in self.sb.get("resources", []) if r["limit"] == {"kind": "daily", "uses": int(head[0])}
                      and (r["ownership"] == "each") == head.endswith("Each")]
            mine = [o for o in wanted if o in self.e["resourceRefs"].get("ordinals", [])]
            if not wanted:
                raise Mismatch(f"{head}: the record has the resources {self.sb.get('resources')}")
            if len(mine or wanted) != 1:
                raise Ambiguous(f"{head}: it could be any of the resources {wanted}")
            out["groups"].append({"kind": "limited", "resourceRefs": {"kind": "some", "ordinals": mine or wanted}, "spells": spells})
            self.checked("limited uses")
        return out

    def act(self, text):
        self.here, self.context = [], "act"
        for s in prose.sentences(text):
            try:
                read(s, "act", self)
            except Unparsed:
                read(s, "tail", self)
        nodes = self.here
        kinds = [n["kind"] for n in nodes if n["kind"] not in ("movement", "ignored")]
        if len(kinds) > 1 and kinds != ["only_after", "make_attack"]:
            raise Unparsed(f"two things in one entry: {kinds}")
        if kinds == ["standard_actions"] and len(nodes) == 1 and not nodes[0]["all"]:
            return {"kind": "action_option", "options": nodes[0]["actions"]}
        if kinds == ["cast"] and len(nodes) == 1 and self.section in ("actions", "bonusActions") and not nodes[0].get("onSelf") \
                and not nodes[0].get("asReaction"):
            # The form of the lists of spells. Limited uses are one pool for all of them.
            own = [e["procedure"] for e in self.sb["actions"] if e.get("procedure", {}).get("kind") == "spellcasting"]
            ability = nodes[0].get("ability") or (own[0]["ability"] if len(own) == 1 else None)
            if ability:
                refs = self.e["resourceRefs"]
                out = {"kind": "spellcasting", "ability": ability, "groups": [
                    {"kind": "limited" if refs["kind"] == "some" else "at_will", "resourceRefs": refs, "spells": nodes[0]["spells"]}]}
                if "noComponents" in nodes[0]:
                    some = nodes[0]["noComponents"] != "spell"
                    out["components"] = {"m": False, "s": some, "v": some}
                if "spellSaveDc" in nodes[0]:
                    out["spellSaveDc"] = {"kind": "fixed", "dc": nodes[0]["spellSaveDc"]}
                return out
        if not kinds:
            return {"kind": "movement", "steps": nodes}
        main = next(n for n in nodes if n["kind"] == kinds[-1])
        rest = [n for n in nodes if n is not main]
        return {**main, **({"besides": rest} if rest else {})}

    def reaction(self, segs):
        if [s[0] for s in segs[:2]] != ["Trigger", "Response"] or len(segs) > 2 and segs[2][0] != "save":
            raise Unparsed(f"segments {[s[0] for s in segs]}")
        when = self.segment(segs[0][2], "trigger")
        does = self.segment(segs[1][2], "response")
        if len(segs) > 2:
            does = does + [{"kind": "may_redirect" if self.redirects else "save", **self.gate(segs[2:])}]
        if self.redirects != (len(segs) > 2 and len(does) > 1) or not does:
            raise Unparsed(f"segments {[s[0] for s in segs]}")
        return {"kind": "reaction", "trigger": when[0], "response": does}


def plainer(node):
    """The words of the production content, where it has any."""
    if node["kind"] in ("if_target_size_at_most", "if_charged"):
        node = {**node, "effects": [plainer(n) for n in node["effects"]]}
    if node["kind"] == "if_target_size_at_most" and len(node["effects"]) == 1:
        inner = node["effects"][0]
        if inner["kind"] == "apply_condition":
            return {**inner, "kind": "apply_condition_if_target_size_at_most", "maxCreatureSize": node["maxCreatureSize"]}
    if node == {"kind": "decrease_hit_point_maximum", "byDamageOf": "all"}:
        return {"kind": "decrease_hit_point_maximum_by_damage_taken"}
    if node["kind"] == "conditions" and len(node["conditions"]) == 1 and set(node) <= {"kind", "conditions", "expiresAt"} \
            and (node["conditions"] == ["prone"] or node.get("expiresAt", {}).get("kind", "").endswith(("turn_start", "turn_end"))):
        return {"kind": "apply_condition", "condition": node["conditions"][0], **({"expiresAt": node["expiresAt"]} if "expiresAt" in node else {})}
    return node
