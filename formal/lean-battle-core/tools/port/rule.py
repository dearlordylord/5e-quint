"""One castable or usable thing of a record, while the mappers put it together, and its Lean text.

`Rule` is an action or a reaction. It may depend on three things that the Lean text takes as
arguments: `a`, the spellcasting ability (`ability`), `slot`, the level of the slot (`slots`), and `x`, a
choice that is made when it is used (`choice`). Each combination is an action with an id of its own.
"""
import re

from core import Missing
from lean import camel, comment, int_, lst, per_ability, struct, where

CASTERS = ["int", "wis", "cha"]


class Eff:
    """An `EffectKind` under construction. All that a phase puts on one creature is one effect."""

    def __init__(self, duration):
        self.expiry, self.concentration, self.ends_on = duration.expiry, duration.concentration, list(duration.ends_on)
        self.answers = list(duration.answers)
        self.sums = {}       # numbers of the contribution, by field
        self.saves = {}      # saveModes and saveBonus, by ability
        self.fields = {}     # other fields of the contribution
        self.lists = {}      # conditions, resistances, riders, …
        self.keep = False    # say that it lasts, even if it does nothing
        self.bars_with = None
        self.size = None
        self.pins = None
        self.speed = {}            # a change of the Speeds: `plus`, `halved`, `doubled`, `grants`
        self.scores = None         # ability scores that it raises to a number
        self.spell_dc = None
        self.fixed = False         # one for all variants and slots, whatever the others are
        self.stays = False         # nobody can send away what it keeps here
        self.more = {}             # other fields of the `EffectKind`, as Lean text
        self.per_source = False    # does one from each caster lie on a creature? See `harmless_twice`

    def add(self, field, n):
        self.sums[field] = self.sums.get(field, 0) + n

    def adv(self, field, mode):
        """Advantage or Disadvantage in `attackModes` or `defenseModes`."""
        self.sums.setdefault(field, {}).setdefault({"advantage": "adv", "disadvantage": "dis"}[mode], 1)

    def save_mode(self, abilities, mode):
        for a in abilities:
            self.saves.setdefault("saveModes", {})[a] = "{ %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[mode]

    def magic_mode(self, mode):
        """On saves against spells and other magical effects."""
        self.once("magicModes", ".all { %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[mode])

    def check_mode(self, abilities, mode):
        self.per_check("checkModes", abilities, "{ %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[mode], "{}")

    def check_bonus(self, abilities, n):
        self.per_check("checkBonus", abilities, int_(n), "0")

    def per_check(self, field, abilities, value, nothing):
        """`x` is one ability that is chosen."""
        if abilities == "x":
            self.once(field, "⟨" + ", ".join(f"if x = .{a} then {value} else {nothing}" for a in ("str", "dex", "con", "int", "wis", "cha")) + "⟩")
        else:
            self.once(field, per_ability(nothing, {a: value for a in abilities}))

    def once(self, field, value):
        if field in self.fields:
            raise Missing(f"value:two {field} in one effect")
        self.fields[field] = value

    def put(self, field, *items):
        self.lists.setdefault(field, []).extend(i for i in items if i not in self.lists.get(field, []))

    @property
    def empty(self):
        return not (self.keep or self.more or self.speed or self.size or self.pins or self.scores or self.spell_dc or self.sums or self.saves or self.fields or self.lists)

    @property
    def harmless_twice(self):
        """Would two of them on one creature do what one does? A condition, Advantage or a Resistance does, a number does not. What is
        about its source only is another thing for each source."""
        return not self.speed and not self.size and not self.spell_dc and set(self.sums) <= {"attackModes", "defenseModes"} \
            and set(self.more) <= {"away", "tethered", "armorBase", "armorFloor", "wards", "wary"} and set(self.saves) <= {"saveModes"} and set(self.fields) <= {"magicModes", "checkModes", "healMost", "noCrit"} \
            and set(self.lists) <= {"conditions", "resistances", "immunities", "conditionImmunities", "markRiders", "bars", "saves"}

    def contribution(self):
        f = {}
        for k in ("attackModes", "defenseModes"):
            if k in self.sums:
                f[k] = struct({m: n for m, n in self.sums[k].items()})
        for k in ("attackBonus", "acBonus"):
            if k in self.sums:
                f[k] = int_(self.sums[k])
        f.update({k: v for k, v in self.fields.items()})
        if "saveModes" in self.saves:
            f["saveModes"] = per_ability("{}", self.saves["saveModes"])
        if "saveBonus" in self.sums:
            f["saveBonus"] = f".all {int_(self.sums['saveBonus'])}"
        return struct(f) if f else None

    def lean(self, ident):
        out = {"id": ident, "contribution": self.contribution(), "expiry": self.expiry}
        ends = self.ends_on + ([".casts"] if "casts" in self.answers else [])
        out["endsOn"] = lst(ends) if ends else None
        for k in ("conditions", "resistances", "immunities", "conditionImmunities", "riders", "markRiders", "modifiers", "checks", "saves", "auras", "bars"):
            if k in self.lists:
                items = self.lists[k]
                out[k] = items[0] if items == ["DamageType.all"] else lst(items)
        out["barsWith"] = self.bars_with
        out["scores"] = self.scores
        out["spellDc"] = self.spell_dc
        out["speed"] = struct({k: lst(v) if isinstance(v, list) else v for k, v in self.speed.items()}) if self.speed else None
        out["size"], out["pins"] = self.size, self.pins
        out["concentration"] = "true" if self.concentration else None
        out.update(self.more)
        out["perSource"] = "true" if self.per_source else None
        out["stays"] = "true" if self.stays else None
        # The area that belongs to the rule has the id of its effect.
        return {k: v.replace("§here§", ident) if isinstance(v, str) else v for k, v in out.items()}


class Duration:
    def __init__(self, expiry=None, concentration=False, ends_on=(), why=None):
        # What ends it early is a `Moment`, or the name of a forced answer that ends it, see `Rule.endings`.
        self.ends_on, self.answers = [e for e in ends_on if e[0] == "."], [e for e in ends_on if e[0] != "."]
        self.expiry, self.concentration, self.why = expiry, concentration, why

    def need(self, what):
        if self.expiry is None:
            raise Missing(f"duration:{self.why or 'none'}({what})", "the record does not say how long it lasts")
        return self


class Place:
    """Where effects land: on whom, after which roll. The mappers of `effect` nodes write into it."""

    def __init__(self, rule, guard=None, subject="target", shared=False, half=False):
        self.rule, self.guard, self.subject, self.shared, self.half = rule, guard, subject, shared, half
        self.packets, self.before, self.after = [], [], []
        self._eff = None
        self.drain = None          # the damage lowers the maximum, but not below this
        self.escape = False        # may somebody else end the effect with an action?

    @property
    def record(self):
        return self.rule.record

    def effect(self, what):
        """The one lasting effect of this place, with the duration of the rule."""
        if self._eff is None:
            self._eff = Eff(self.rule.duration.need(what))
        return self._eff

    def lasting(self, eff):
        """A lasting effect of its own, with a duration of its own."""
        self.before.append(("effect", eff))

    def op(self, lean, late=False):
        (self.after if late else self.before).append(("op", lean))

    def raw(self, instruction):
        """An instruction with a guard of its own."""
        self.before.append(("raw", instruction))

    def instr(self, op, guard=None):
        g = guard or self.guard
        return "{ op := " + op + (f", guard := .{g}" if g else "") + " }"

    def close(self):
        """The instructions of this place in order: effects, damage, the rest."""
        rule, out = self.rule, []
        bound_prone = self._eff is not None and ".standing" in self._eff.lists.get("bars", []) \
            and any(what == "prone" for what, _ in self.before)
        if bound_prone:
            self._eff.put("conditions", ".prone")
        if self._eff is not None and not self._eff.empty:
            self.before.insert(0, ("effect", self._eff))
        if self.escape:
            if self._eff is None:
                raise Missing("effect:target_effect_escape_action(no effect)")
            rule.escapes.append(self._eff)
        for what, x in self.before:
            if what == "prone":
                if not bound_prone:
                    out.append(self.instr(".applyEffect prone .target"))
            else:
                out.append(x if what == "raw" else self.instr(rule.apply(x, self.subject) if what == "effect" else x))
        damage = None
        if self.packets and not self.shared:
            if self.drain is not None:
                # Only after a failure. After a success it is half of the damage and nothing else.
                [p] = self.packets
                damage = self.instr(f".damage [{p[:-2]}, drains := true, drainsTo := {self.drain} }}]")
                if self.half:
                    damage += ", { op := .damage " + lst(self.packets) + " (half := true), guard := .saved }"
            elif self.half:
                damage = "{ op := .damage " + lst(self.packets) + " (half := true) }"
            else:
                damage = self.instr(".damage " + lst(self.packets))
        return out, damage, [self.instr(x) for _, x in self.after]


class Rule:
    def __init__(self, record, name="action", word=None, block=0):
        self.record, self.name, self.word, self.block = record, name, word or record.word, block
        self.ability = False
        self.level = None          # spell level
        self.slots = None          # the levels of slot that are offered
        self.scaled = False        # does the text mention `slot`?
        self.choice = None         # (Lean type, [(word, term)])
        self.cost = {}
        self.resource = None       # (term, uses)
        self.reaction = None       # {"trigger", "role", "aim"}
        self.targeting = None
        self.cast_targeting = None
        self.direct_cast_attachments = []
        self.target_requires = []
        self.lead = []             # what comes before the phases
        self.limits = {}           # `tiers`, `most`, `pool` of the action
        self.requires = []
        self.concentration = False
        self.school = None
        self.duration = Duration()
        self.shared, self.body = [], []
        self.effects = []          # (Eff, name)
        self.repeats = []          # (index of the effect, trigger, ability, dc)
        self.instead = False       # does it take the place of an attack of the Attack action?
        self.quiet = False         # does an effect on the caster say that it lasts, and none on a target?
        self.anchor = None         # that effect, if it says more than that the spell lasts
        self.anchored = False      # does an effect on the caster carry what comes later?
        self.turn_mark = None      # set in the turn of casting: "on your later turns"
        self.move = None           # (price, later turns only) of moving the area
        self.single = False        # is a phase read for one creature, without a shared roll?
        self.facts = []            # (word, fact) about who is in the area
        self.hit = None            # it follows a hit of the caster: the `Occasion`s
        self.alters = []
        self.also = []             # more triggers of the same reaction: {"trigger", "role"}
        self.against = None        # (creature types, one more packet against them)
        self.later_starts = []     # (effect, operation) at the start of each turn of the target
        self.later_damage = []     # (effect, packet) at the end of the target's next turn
        self.escapes = []          # effects that another creature can end with an action
        # What belongs to it besides: (name, "ActionSpec" | "ReactionSpec", fields). `§0§` stands for effect 0.
        self.derived = []
        self.verbal = False        # does casting it need words?
        self.home = None           # the first id of the spell, if this is that spell cast from an item
        self.by_slot = False       # do they depend on the slot? Then the effect does too, and there is only one
        self.feature = True        # does each feature get a word of its own for a sheet?
        self.price_only = False
        self.free = False          # cast without a slot
        self.pool = None           # uses of its own, for an item or a feature that casts it
        self.dc = None             # a printed DC instead of the caster's
        self.charges = None        # (resource term, for the lowest slot, for each level more): an item casts it
        self.feature_base = None   # first id of the features, if they are not at the start of the block
        self.lasting_late = False  # may an effect that comes later outlast the turn?
        self.fixed = []            # (effect, name): the same for all variants and slots
        self.magic_action = False  # is it the Magic action, and no spell?
        self.mode = None           # which of several effects that the caster chooses among
        self.borrows = set()       # effects of those
        self.modules = set()       # other modules that it takes something from
        self.spare = None          # another pool that whoever knows the spell has: (term, number)
        self.general = 0           # which of them is the one without an ability

    @property
    def after_magic(self):
        """What a spell or an item still does later, or an item at once: a magical effect, but nobody casts."""
        return ".effect" if self.level is not None or self.record.kind == "magic_item" else ".mundane"

    # ---- arguments

    def choose(self, lean_type, options, cut=None):
        """A choice made when the rule is used. `x` stands for it."""
        if self.choice and self.choice != (lean_type, options):
            raise Missing("value:two choices in one rule")
        self.choice = (lean_type, options)
        return "x"

    @property
    def args(self):
        out = []
        if self.variants is not None:
            out.append("(v : Nat)")
        if self.ability:
            out.append("(a : Ability)")
        if self.choice:
            out.append(f"(x : {self.choice[0]})")
        return out

    @property
    def variants(self):
        """What `v`, `a` and `x` can be. `None`: nothing to choose."""
        if not self.ability and not self.choice:
            return None
        abilities = CASTERS if self.ability else [None]
        choices = self.choice[1] if self.choice else [(None, None)]
        return [(a, w, t) for w, t in choices for a in abilities]

    def ident(self, extra):
        """An id in the block of the record: ten for each variant."""
        base = self.record.base + self.block
        if self.variants is None:
            return f"⟨{base} + {extra}⟩" if extra == "slot" else f"⟨{base + int(extra)}⟩"
        return f"⟨{base} + 10 * v + {extra}⟩"

    @property
    def blocks(self):
        """Blocks of 100 ids: one for the rule and its effects, and one for each action that belongs to it and has
        no place there. Reactions are counted by themselves."""
        actions = sum(1 for _, t, _ in self.derived if t == "ActionSpec")
        reactions = sum(1 for _, t, _ in self.derived if t == "ReactionSpec") + bool(self.reaction)
        wide = (10 * len(self.variants or [0]) + 99) // 100
        return self.block // 100 + wide * max(1, 1 + actions if not self.reaction else actions, reactions)

    def derived_place(self, i):
        """First id of derived rule `i`."""
        name, sort, _ = self.derived[i]
        before = sum(1 for _, t, _ in self.derived[:i] if t == sort)
        wide = 100 * ((10 * len(self.variants or [0]) + 99) // 100)
        first = before + (sort == "ActionSpec" and not self.reaction or sort == "ReactionSpec" and bool(self.reaction))
        return self.record.base + self.block + wide * first

    def call(self, name, slot=False):
        args = [a.split(" ")[0][1:] for a in self.args] + (["slot"] if slot else [])
        return f"({name} {' '.join(args)})" if args else name

    def finish(self):
        """All is read. A rule without anything that the model can see costs its price, and if it needs
        Concentration it still takes the place of another one and can be lost. An effect without content says so."""
        if self.record.missing:
            return
        self.body = self.lead + self.body
        self.price_only = not (self.body or self.alters)
        if self.targeting == ".self" or self.reaction and self.reaction["aim"] == ".self":
            for eff, _ in self.effects:
                eff.per_source = False
        if self.targeting is None and getattr(self, "holder", False):
            self.targeting = ".creatures 1"  # whoever holds the object that is touched
        if getattr(self, "others", False) and self.targeting == ".creatures 1":
            self.targeting += " (others := true)"
        if self.price_only:
            if not any(w.startswith(("effect:", "roll:")) for w in self.record.ignored):
                raise Missing("content:no effects", "the record says that something happens and not what")
            if self.targeting is None or "everybody" in self.targeting:
                # A place or an area: the caller knows who is there. Nobody is chosen.
                self.targeting, self.target_requires = ".self", []
            if self.duration.expiry and self.reaction is None:
                # It is in effect, for whoever asks how long and on whom.
                self.body.append("{ op := " + self.apply(Eff(self.duration), "target") + " }")
        if self.targeting is None and self.reaction is None:
            raise Missing("phase:no targets")
        if self.concentration and not self.effects:
            raise Missing("concentration:no effect", "it lasts, but the model has nothing that lasts")
        for n, (eff, trigger, ability, dc, again) in enumerate(self.repeats):
            k = self.number_of(eff)
            self.derived.append(("repeatSave" + (str(n + 1) if n else ""), "ReactionSpec", self.forced(trigger, k, [
                f"{{ op := .saveRoll .{ability} {dc} }}", *again, self.ending(k, "saved")])))
        if self.later_damage and self.targeting == ".creatures everybody":
            # For the caster itself "the end of its next turn" is not the next end of a turn of its own.
            self.targeting += " (others := true)"
            self.record.cut("the caster in its own area")
        for eff, packet in self.later_damage:
            k = self.number_of(eff)
            self.derived.append(("later", "ReactionSpec", self.forced(".turnEnds", k, [f"{{ op := .damage [{packet}] }}", self.ending(k)])))
        for eff, op in self.later_starts:
            k = self.number_of(eff)
            self.derived.append(("atStart", "ReactionSpec", self.forced(".turnStarts", k, [f"{{ op := {op} }}"])))
        if self.reaction and self.level is not None:
            # A spell that is an answer fires no `casts`, so it says itself what it ends.
            if self.concentration:
                self.body.insert(0, "{ op := .endConcentration .source }")
            self.body.insert(0, "{ op := .endEffect (.endedBy .casts) .source }")
        for k, (eff, name) in enumerate(self.effects):
            for word in [w for i, w in enumerate(eff.answers) if w not in eff.answers[:i]]:
                self.endings(k, name, word)
        if hasattr(self, "exiles"):
            # "The target doesn't return if the spell lasts for 1 minute."
            eff, gone, who = self.exiles
            k = self.number_of(eff)
            self.effects.append((gone, self.prefix("gone")))
            self.derived.append(("fullTime", "ReactionSpec", {
                "magic": self.after_magic, "trigger": ".turnStarts", "role": ".other", "requires": f"[.turnsLeft §{k}§.id 1 1]", "aim": ".self",
                "forced": "true", "body": lst([f"{{ op := .applyEffect §{len(self.effects) - 1}§ .target, {who} }}", self.ending(k)])}))
        if hasattr(self, "flight"):
            # Dash is as many steps again as the Speed has, for each Speed.
            eff, word = self.flight
            k, fast = self.number_of(eff), Eff(Duration(".endOfTurn"))
            fast.speed["doubled"] = "true"
            self.effects.append((fast, self.prefix("dashing")))
            self.derived.append(("flees", "ReactionSpec", {
                "magic": self.after_magic, "trigger": ".turnStarts", "role": ".target", "requires": f"[.hasEffect §{k}§.id, .has .{word}]",
                "aim": ".self", "forced": "true", "body": f"[{{ op := .applyEffect §{len(self.effects) - 1}§ .target }}]"}))
        for eff in self.escapes:
            k = self.number_of(eff)
            self.derived.append(("escape", "ActionSpec", {
                "magic": ".mundane", "cost": "{ budget := { actions := 1 } }", "targeting": ".creatures 1 (others := true)",
                "targetRequires": f"[.hasEffect §{k}§.id]", "body": lst([self.ending(j) for j in [k, *getattr(self, "stages", [])]])}))

    def endings(self, k, name, word):
        """Something that happens ends effect `k`: a consequence for its bearer."""
        own = f"§{k}§.id"
        gone = f"[{{ op := .endEffect (.kind {own}) .target }}]"
        def add(suffix, **fields):
            self.derived.append((name + suffix, "ReactionSpec", {"magic": self.after_magic, "forced": "true", "body": gone, **fields}))
        if isinstance(word, tuple):
            # A consequence that the effect itself brings.
            suffix, fields = word
            self.derived.append((name + suffix.capitalize(), "ReactionSpec", {
                "magic": self.after_magic, "forced": "true", "requires": f"[.hasEffect {own}]", "aim": ".self", **fields}))
            return
        if word == "sideHarm":
            # The bearer sees to it, or the one who has caused it, for a bearer that the damage has brought down.
            harm = {"trigger": ".damaged", "bySide": f"some {own}"}
            add("Harmed", role=".target", requires=f"[.hasEffect {own}]", aim=".self", **harm)
            add("Felled", role=".anyone", mine=f"some {own}", aim=".target", **harm)
        elif word == "recasts":
            # The new casting says so before it does anything. Whoever had the old one loses it, at whatever level that was cast.
            tag = self.record.base + self.block
            if self.reaction:
                raise Missing("early:recasts(an answer)")
            again = f"{{ op := .deed (.announce {tag}) }}"
            if again not in self.body:
                self.body.insert(0, again)
            lose = f"[{{ op := .deed (.release (.kind {own})) }}]"
            self.derived.append((name + "Again", "ReactionSpec", {"magic": self.after_magic, "trigger": f"(.announced {tag})", "role": ".source",
                                                                 "aim": f".bearer {own}", "forced": "true", "body": lose}))
            self.derived.append((name + "Again2", "ReactionSpec", {"magic": self.after_magic, "trigger": f"(.announced {tag})", "role": ".source",
                                                                  "requires": f"[.hasEffect {own}]", "aim": ".self", "forced": "true", "body": lose}))
        elif word in ("casts", "harms"):
            # Somebody that does it is up, so one answer is enough.
            add(word.capitalize(), trigger={"casts": ".casts", "harms": ".damaged"}[word], role=".source", requires=f"[.hasEffect {own}]", aim=".self")
        else:
            raise Missing(f"early:{word}")

    def number_of(self, eff):
        return next(k for k, (e, _) in enumerate(self.effects) if e is eff)

    def forced(self, trigger, k, body, **more):
        """A consequence for whoever bears effect `k`, against the numbers of whoever caused it."""
        return {"magic": self.after_magic, "trigger": trigger, "role": ".target", "requires": f"[.hasEffect §{k}§.id]",
                "aim": ".self", "onBehalf": f"some §{k}§.id", "forced": "true", "body": lst(body), **more}

    def tag(self, n=0):
        """The number of an announcement of this rule, for `Deed.announce`: one for each variant and slot. What it depends on is known
        only when all is read, see `filled`."""
        return f"(§tag{n}§)"

    def ending(self, k, guard=None):
        return f"{{ op := .endEffect (.kind §{k}§.id) .target" + (f", guard := .{guard}" if guard else "") + " }"

    # ---- effects

    def apply(self, eff, subject):
        k = len(self.effects)
        name = "effect" if k == 0 else f"effect{k + 1}"
        self.effects.append((eff, self.prefix(name)))
        # SRD "Combining Spell Effects": the effects of two castings lie on a creature for as long as each of them lasts.
        # Of the numbers only one casting counts (`Creature.counting`).
        eff.per_source = subject == "target" or self.level is not None
        return f".applyEffect §{k}§ .{subject}"

    # Two castings of one spell do not add up, whoever casts them. So an effect has one id for all casters,
    # unless a repeated save has to know the caster's ability.

    def castings(self, k, eff):
        """What an effect has in common with other castings of the spell that have another id: at another level, or from an item."""
        out, base = {}, (self.home if self.home is not None else self.record.base + self.block)
        if not eff.harmless_twice and (self.home is not None or self.effect_args):
            out["sameAs"] = f"some ⟨{base + (self.level if self.by_slot else k)}⟩"
            out["potency"] = "slot" if self.by_slot else None
            out["perSource"] = "true"        # it lies beside the others, and one of them counts
        if self.level is not None and len(self.effects) + len(self.fixed) > 1:
            out["ofSpell"] = f"some {base}"
        if self.level is not None and self.duration and self.duration.why == "instantaneous":
            out["lingers"] = "true"        # the spell is over, and so it cannot be dispelled
        return out

    @property
    def effect_args(self):
        return self.plain_args + (["(slot : Nat)"] if self.by_slot else [])

    @property
    def shares_effect(self):
        """Is the effect the same whoever casts it?"""
        return self.ability and not self.repeats and not self.derived

    @property
    def plain_args(self):
        if not self.shares_effect or not self.ability:
            return self.args
        return ["(v : Nat)", self.args[-1]] if self.choice else []

    def effect_call(self, k):
        name = self.effects[k][1]
        if self.effects[k][0].fixed:
            return name
        if not self.shares_effect:
            return self.call(name, slot=self.by_slot)
        return f"({name} (v / 3) x)" if self.choice else name

    def effect_text(self, k, v, a, x, slot=None):
        """Effect `k` of the variant `v`, as another module writes it."""
        name = self.effects[k][1]
        if self.effects[k][0].fixed:
            return name
        if not self.shares_effect:
            args = [str(v)] * (self.variants is not None) + [f".{a}"] * self.ability + [x] * bool(self.choice) + [str(slot)] * self.by_slot
        else:
            args = [str(v // 3), x] if self.choice else []
        return " ".join([name] + args)

    def filled(self, text):
        """The effects by name, now that it is known what they depend on."""
        for k in range(len(self.effects)):
            text = text.replace(f"§{k}§", self.effect_call(k))
        more = (" + 10 * v" if self.variants is not None else "") + (" + slot" if self.by_slot else "")
        text = re.sub("§tag(\\d+)§", lambda m: f"{self.record.base + self.block + int(m[1])}{more}", text)
        return text

    def prefix(self, name):
        return name if self.name in ("action", "reaction") else self.name + camel(name)

    # ---- Lean text

    def features(self):
        """The features that let a creature use it: one for each spellcasting ability."""
        base = self.first_feature
        return [(a, base + i) for i, a in enumerate(CASTERS)] if self.ability else [(None, base + self.general)]

    @property
    def first_feature(self):
        return self.record.base + self.block if self.feature_base is None else self.feature_base

    def text(self, section):
        ev = " ".join(self.args)
        ev = f" {ev}" if ev else ""
        out = []
        for k, (eff, name) in enumerate(self.effects):
            if eff.fixed:
                out.append(where(f"{name} : EffectKind", {**eff.lean(f"⟨{self.record.base + self.block + 99 - k}⟩"), **self.castings(k, eff), "sameAs": None, "potency": None}))
                continue
            ee = " ".join(self.effect_args)
            if self.by_slot and k:
                raise Missing("rule:two effects that depend on the slot")
            ident = self.ident("slot" if self.by_slot else k) if self.effect_args else f"⟨{self.record.base + self.block + k}⟩"
            out.append(where(f"{name}{' ' + ee if ee else ''} : EffectKind", {**eff.lean(ident), **self.castings(k, eff)}))
        for k, (eff, name) in enumerate(self.fixed):
            fields = eff.lean(f"⟨{self.record.base + self.block + 90 + k}⟩")
            fields.update({f: v for f, v in self.castings(k, eff).items() if f in ("ofSpell", "lingers")})
            fields = {f: v.replace("§zones§", lst([f"⟨{i}⟩" for i in self.effect_ids()])) if isinstance(v, str) else v for f, v in fields.items()}
            out.append(where(f"{name} : EffectKind", fields))
        requires = [f".hasFeature ⟨{self.first_feature} + v % 3⟩" if self.ability else f".hasFeature ⟨{self.first_feature + self.general}⟩"]
        requires += self.requires
        slot = self.slots is not None and self.reaction is None
        magic = self.after_magic if self.level is None else (".cantrip" if self.level == 0 else
                                                       ".spell slot" if slot else f".spell {self.level}")
        cost = {"budget": struct(self.cost) if self.cost else None}
        if self.charges:
            term, low, more = self.charges
            cost["resource"] = f"some ({term}, {low})" if not more else f"some ({term}, {low} + {more} * (slot - {self.slots[0]}))"
        elif self.slots is not None and not self.free:
            cost["resource"] = "some (.spellSlot slot, 1)" if slot else f"some (.spellSlot {self.level}, 1)"
        elif self.resource:
            cost["resource"] = f"some ({self.resource[0]}, {self.resource[1]})"
        magical = "true" if self.magic_action and not self.reaction and self.level is None else None
        common = {"magic": magic, "verbal": "true" if self.verbal else None, "magicAction": magical, "school": f"some .{self.school}" if self.school and not self.reaction else None}
        if self.reaction:
            fields = {"id": self.ident(0), **common, "trigger": self.reaction["trigger"], "role": self.reaction["role"],
                      "requires": lst(requires), "aim": self.reaction["aim"], "cost": struct(cost), "body": self.filled(lst(self.body))}
            if self.hit:
                fields.update({"occasions": self.hit, "alters": f"[.addPackets {lst(self.alters)}]"})
            if self.against:
                types, more = self.against
                fields["targetRequires"] = f"[.notOfType {lst(types)}]"
                other = {**fields, "id": self.ident(1), "targetRequires": f"[.ofType {lst(types)}]",
                         "alters": f"[.addPackets {lst(self.alters + [more])}]"}
                out.append(where(f"{self.prefix('against')}{ev} : ReactionSpec", other))
            for i, more in enumerate(self.also):
                out.append(where(f"{self.prefix(f'also{i + 1}')}{ev} : ReactionSpec", {**fields, "id": self.ident(5 + i), **more}))
            out.append(comment(section) + "\n" + where(f"{self.prefix('reaction')}{ev} : ReactionSpec", fields))
        else:
            fields = {"id": self.ident("slot" if slot else 0), **common, "requires": lst(requires) if requires else None,
                      "cost": struct(cost), "attack": "some AttackAction.noAttack" if self.instead else None, "targeting": self.targeting,
                      "castTargeting": f"some {self.cast_targeting}" if self.cast_targeting else None,
                      **self.limits, "targetRequires": self.filled(lst(self.target_requires)) if self.target_requires else None,
                      "concentration": "true" if self.concentration else None,
                      "shared": lst(self.shared) if self.shared else None, "body": self.filled(lst(self.body))}
            sv = f"{ev} (slot : Nat)" if slot else ev
            out.append(comment(section) + "\n" + where(f"{self.prefix('action')}{sv} : ActionSpec", fields))
        for i, (name, sort, fields) in enumerate(self.derived):
            first = self.derived_place(i)
            ident = f"⟨{first}" + (" + 10 * v" if self.variants is not None else "") + (" + slot" if self.by_slot else "") + "⟩"
            args = ev + (" (slot : Nat)" if self.by_slot else "")
            fields = {k: self.filled(f).replace("§id§", ident) if isinstance(f, str) else f for k, f in fields.items()}
            out.append(where(f"{self.prefix(name)}{args} : {sort}", {"id": ident, **fields}))
        return out

    def over(self, items):
        """A list with one entry of `items` for each variant."""
        if not items:
            return None
        body = lst(items)
        vs = self.variants
        if vs is None:
            return body
        if not self.choice:
            return f"casters.flatMap fun (v, a) => {body}"
        rows = lst([lst_tuple([str(i), f".{a}" if a else None, t]) for i, (a, _, t) in enumerate(vs)])
        names = "(v, a, x)" if self.ability else "(v, x)"
        types = f"Nat × Ability × {self.choice[0]}" if self.ability else f"Nat × {self.choice[0]}"
        return f"({rows} : List ({types})).flatMap fun {names} => {body}"

    def each(self, name, slot):
        """The rule `name` for each variant, and for each level of slot if it depends on that."""
        if not slot:
            return paren(self.over([self.call(name)]))
        many = f"{slots_text(self.slots)}.map fun slot => {self.call(name, slot=True)}"
        return f"({many})" if self.variants is None else "(" + self.over(["@"]).replace("[@]", many) + ")"

    def rules(self):
        """The parts of the `RuleSet`."""
        out = {"actions": [], "reactions": [], "effects": []}
        slot = self.slots is not None and self.reaction is None
        if self.reaction:
            out["reactions"].append(self.each(self.prefix("reaction"), False))
            out["reactions"] += [self.each(self.prefix(f"also{i + 1}"), False) for i in range(len(self.also))]
            if self.against:
                out["reactions"].append(self.each(self.prefix("against"), False))
        else:
            out["actions"].append(self.each(self.prefix("action"), slot))
        for name, sort, _ in self.derived:
            out["actions" if sort == "ActionSpec" else "reactions"].append(self.each(self.prefix(name), self.by_slot))
        if self.fixed:
            out["effects"].append(lst([n for _, n in self.fixed]))
        if self.effects:
            if self.by_slot:
                out["effects"].append(self.each(self.effects[0][1], True))
                out["effects"] += [n for e, n in self.effects if e.fixed]
            elif not self.shares_effect:
                out["effects"].append(paren(self.over([self.effect_call(k) for k in range(len(self.effects))])))
            elif self.choice:
                rows = lst([lst_tuple([str(i), t]) for i, (_, t) in enumerate(self.choice[1])])
                items = lst([f"({n} v x)" for _, n in self.effects])
                out["effects"].append(f"(({rows} : List (Nat × {self.choice[0]})).flatMap fun (v, x) => {items})")
            else:
                out["effects"].append(lst([n for _, n in self.effects]))
        return out

    def words(self):
        """Scenario words: `srd-fireball.int`, `srd-fireball.int/5`, `srd-lesser-restoration/blinded`."""
        base, out = self.record.base + self.block, []
        kind = "reaction" if self.reaction else "action"
        for v, (a, w, _) in enumerate(self.variants or [(None, None, None)]):
            word = "srd-" + self.word + (f".{a}" if a else "") + (f"/{self.mode}" if self.mode else "") + (f"/{w}" if w else "")
            if self.slots is not None and not self.reaction:
                for s in self.slots:
                    out.append((word + ("" if s == self.slots[0] else f"/{s}"), kind, base + 10 * v + s))
            else:
                out.append((word, kind, base + 10 * v))
                out += [(word, kind, base + 10 * v + 5 + i) for i in range(len(self.also))]
                if self.against:
                    out.append((word + "-" + self.against[0][-1][1:], kind, base + 10 * v + 1))
        for i, (name, sort, fields) in enumerate(self.derived):
            if sort != "ActionSpec" and "forced" in fields:
                continue
            for v, (a, w, _) in enumerate(self.variants or [(None, None, None)]):
                word = f"srd-{self.word}.{name}" + (f".{a}" if a else "") + (f"/{w}" if w else "")
                for s in self.slots if self.by_slot else [None]:
                    out.append((word + (f"/{s}" if s and s != self.slots[0] else ""), "action" if sort == "ActionSpec" else "reaction",
                                self.derived_place(i) + 10 * v + (s or 0)))
        return out

    def fact_words(self):
        """`in-srd-insect-plague.wis`: the creature is in the area of that spell."""
        out = []
        for word, fact in dict.fromkeys(self.facts):
            for v, (a, w, _) in enumerate(self.variants or [(None, None, None)]):
                for s in self.slots if self.by_slot else [None]:
                    ident = self.record.base + self.block + 10 * v + (s or 0)
                    out.append((f"{word}-srd-{self.word}" + (f".{a}" if a else "") + (f"/{w}" if w else "")
                                + (f"/{s}" if s and s != self.slots[0] else ""), f"{fact} ⟨{ident}⟩"))
        return out

    def effect_ids(self):
        base = self.record.base + self.block
        if self.by_slot:
            return [base + 10 * v + s for v in range(len(self.variants or [0])) for s in self.slots] \
                + [base + 99 - k for k, (e, _) in enumerate(self.effects) if e.fixed]
        n = len(self.variants or [0]) if not self.shares_effect else len(self.choice[1]) if self.choice else 1
        return [base + 10 * v + k for v in range(n) for k in range(len(self.effects))]


def lst_tuple(items):
    return "(" + ", ".join(i for i in items if i is not None) + ")"


def paren(text):
    return text if text is None or text.startswith("[") else f"({text})"


def slots_text(slots):
    return f"(slots {slots[0]} {slots[-1]})"


def packet(dice, type_, bonus=None, needs=None):
    return struct({"dice": dice, "bonus": bonus, "type": type_, "needs": needs})
