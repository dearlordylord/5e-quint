"""What the forms that the production content does not have mean in Lean. Each is a mapper like those in `kinds/`.

Nothing is added to the vocabulary. What has no word raises `Missing`, and then the entry stays text (`prose.executable`)."""
from core import Missing, Record, maps
from kinds.attack_advantage_when import SAYS, edge
from kinds.damage_type import damage_type
from kinds.effect_grant_spell_access import GAPS, Captured, translated
from kinds.limits import limits
from kinds.onHit_decrease_hit_point_maximum_by_damage_taken import drain
from kinds.onHit_apply_condition import EXPIRY, unhealing
from kinds.procedure_attack_roll import attack_roll, printed_dice
from kinds.procedure_spellcasting import entry_
from kinds.standard_actions import bodies
from lean import camel, int_, lst, struct, where
from prose.data_forms import held_by

PLACES = "places are not part of the model: the caller moves the creatures"
CHOSEN = "the caller names the creatures: who is in range, in the area, in sight, or an enemy"
BUDGET = {"actions": "actions", "bonusActions": "bonusActions", "legendaryActions": "legendary"}

# Forms that take the price of limited uses themselves.
LIMITED = ("save_with_effects", "reaction", "attack_roll_against_the_held", "movement", "area_damage", "boon", "standard_actions", "cast", "make_attack")

# The word that is missing for a node that has no mapper.
WORDS = {
    "speed": "effect:modify_speed(for a while)", "if_charged": "fact:it moved straight toward the target before the hit",
    "burning": "onHit:burning", "slowed": "effect:an action or a Bonus Action, not both", "dies_at_zero": "onHit:dies at 0 Hit Points",
    "damage_unless": "damage:other dice under a condition", "armor_corrodes": "onHit:armor gets worse", "armor_class": "effect:armor class for a while",
    "exhaustion": "effect:exhaustion", "roll_modifier": "effect:a modifier of some rolls for a while", "source_heals": "onHit:heals the source by the damage",
    "at_most_hit_points": "guard:Hit Points of the target", "immune_to_this_source": "action:immune to this creature's effect only",
    "attached": "onHit:attached", "if_dropped_to_zero": "onHit:Stable instead of dying", "becomes_lycanthrope": "onHit:lycanthropy",
    "no_healing": "effect:prevent_hit_point_regain", "action_or_bonus_action_and_no_reaction": "effect:an action or a Bonus Action, not both",
    "weakened": "effect:a modifier of some rolls for a while", "no_verbal_spells": "effect:no Verbal spells", "not_a_target_of": "target:not with one attack",
    "conditions": "condition:one that hangs on another", "if_target_size_at_most": "guard:size of the target after a save",
    "apply_condition_if_target_size_at_most": "guard:size of the target after a save", "shape_shift": "procedure:another shape",
}


def missing(node):
    raise Missing(WORDS.get(node.kind, f"prose:{node.kind}"), "a parsed sentence without a word in Lean")


def number(monster, sort):
    """The next free id of the block for an effect, an action or a reaction of these shapes: 40 to 59."""
    counts = monster.__dict__.setdefault("prose", {})
    n = counts[sort] = counts.get(sort, -1) + 1
    if n >= 20:
        raise Missing("ids:more than 20 of a sort in one stat block")
    return 40 + n


def ignore(record, what, why):
    record.ignored.setdefault(f"prose:{what}", why)


# ---------------------------------------------------------------- what is done to the target

class Setting:
    """Where nodes land: after which roll, and what to repeat a save with."""

    def __init__(self, monster, place, guard=None, ability=None, dc=None):
        self.monster, self.place, self.guard, self.ability, self.dc = monster, place, guard, ability, dc
        self.record, self.out = monster.record, monster.out
        self.first = None          # the first lasting effect

    def instr(self, op, guard=None):
        guard = guard or self.guard
        return "{ op := " + op + (f", guard := .{guard}" if guard else "") + " }"

    def expiry(self, node):
        """`node`: where the prose says when it ends."""
        kind = node.kind
        if kind in ("minutes", "hours"):
            return f".startOfSource {node[kind] * (10 if kind == 'minutes' else 600)}"
        if kind in ("current_turn_end", "target_current_turn_end"):
            return ".endOfTurn"
        if kind not in EXPIRY:
            raise Missing(f"duration:{kind}")
        return EXPIRY[kind]

    def effect(self, fields, says=()):
        """An `EffectKind` of the monster: its Lean name. `says`: what the other engine calls it, besides its conditions."""
        n = number(self.monster, "effect")
        ident, name = self.monster.ident(n), f"lasting{n - 40}"
        self.out.defs.append(where(f"{name} : EffectKind", {"id": f"⟨{ident}⟩", **fields}))
        self.out.effects.append(name)
        self.out.effect_names[str(ident)] = list(says)
        return name

    def apply(self, name, on="target"):
        self.first = self.first or name
        return self.instr(f".applyEffect {name} .{on}")

    def forced(self, name, trigger, body, more=()):
        """A consequence for whoever bears the effect `name`, against the numbers of whoever caused it."""
        n = number(self.monster, "reaction")
        self.out.defs.append(where(f"after{n - 40} : ReactionSpec", {
            "id": f"⟨{self.monster.ident(n)}⟩", "magic": ".mundane", "trigger": trigger, "role": ".target",
            "requires": lst([f".hasEffect {name}.id", *more]), "aim": ".self", "onBehalf": f"some {name}.id", "forced": "true", "body": lst(body)}))
        self.out.reactions.append(f"after{n - 40}")

    def packet(self, node):
        dice, sides, flat = printed_dice(node)
        return struct({"dice": f".dice (.flat {dice}) {sides}", "bonus": f".flat {flat}" if flat else None,
                       "type": f".fixed {damage_type(node['damageType'], None)}"})

    # ---- one node

    def does(self, node, second=()):
        """Instructions for a node. `second` is what a second failed save does."""
        kind = node.kind
        if kind == "ignored":
            ignore(self.record, node["why"], node["why"])
            return []
        if kind == "forced_movement":
            node["direction"], node.get("maxCreatureSize")
            self.record.close(node["distance"] if "distance" in node else node["feet"])
            ignore(self.record, kind, PLACES)
            return []
        if kind == "apply_condition":
            if node["condition"] == "prone":
                return [self.instr(".applyEffect prone .target")]
            return [self.apply(self.effect({"expiry": self.expiry(node["expiresAt"]), "conditions": f"[.{node['condition']}]"}))]
        if kind == "conditions":
            return self.conditions(node, second) + (self.lying() if "unconscious" in node["conditions"] else [])
        if kind == "cannot_use":
            return [self.apply(self.effect({"expiry": self.expiry(node["expiresAt"]), "bars": lst([f".{c}" for c in node["counters"]])}))]
        if kind == "speed" and "to" in node:
            node.want("to", 0)
            return [self.apply(self.effect({"expiry": self.expiry(node["expiresAt"]), "bars": "[.movement]"}))]
        if kind == "speed" and "change" in node:
            # Two hits that take 10 feet take 20: the SRD says so where they do not (Slow).
            less = {"speed": "{ halved := true }"} if node["change"] == "half" else {"speed": f"{{ plus := {int_(node['change'] // 5)} }}", "stacks": "true"}
            return [self.apply(self.effect({"expiry": self.expiry(node["expiresAt"]), **less}, ["speed-modifier"]))]
        if kind == "burning":
            self.out.imports.add("Dnd.Features.Burning")
            self.out.borrow("Burning.effect")
            return [self.instr(".applyEffect Burning.effect .target")]
        if kind == "next_attack_roll":
            return self.next_attack(node)
        if kind == "if_target_size_at_most" and all(n.raw["kind"] in ("forced_movement", "ignored") for n in node["effects"]):
            node["maxCreatureSize"]
            return [i for n in node["effects"] for i in self.does(n)]
        if kind == "curse":
            # A curse by itself does nothing. What it does while it lasts is in the list.
            node.get("expiresAt")
            return [i for n in node["does"] for i in self.does(n)]
        missing(node)

    def next_attack(self, node):
        mode = {"advantage": "{ adv := 1 }", "disadvantage": "{ dis := 1 }"}[node["mode"]]
        field, moment = ("defenseModes", ".attacked") if "against" in node else ("attackModes", ".attacks")
        by = node.get("by") or node["against"]
        return [self.apply(self.effect({"contribution": f"{{ {field} := {mode} }}", "expiry": self.expiry(node["expiresAt"]), "endsOn": f"[{moment}]"},
                                       ["next-attack-roll-against-self" if "against" in node else "next-attack-roll-by-self"]), by)]

    def lying(self):
        """SRD "Unconscious": "When this condition ends, you remain Prone." So Prone is an effect of its own, for whoever got the condition."""
        return [f"{{ op := .applyEffect prone .target, guard := .if_ [{'.target (.has .unconscious)'}] }}"]

    def conditions(self, node, second):
        fields, repeated, once = {}, node.get("repeatSave"), node.get("repeatOnce")
        if "untilDestroyed" in node:
            raise Missing("effect:create_object", "a web with Armor Class and Hit Points")
        tags = node["conditions"]
        if "escapeDc" in node:
            fields["escape"] = ("some { ways := [.check .str (some .athletics), .check .dex (some .acrobatics)], "
                                f"dc := .flat {node['escapeDc']}{', modes := { dis := 1 }' if node.get('escapeMode') else ''} }}")
            # "The condition also ends if the grappler has the Incapacitated condition." Whether it is too far away the caller says with `torn-away`.
            fields["expiry"], fields["tethered"] = ".never", "true"
            if len(tags) > 1:
                fields["barsWith"] = "some .grappled"
        elif "expiresAt" in node:
            fields["expiry"] = self.expiry(node["expiresAt"])
        elif repeated and "succeedsAfterMinutes" in repeated:
            # Ten turns of the target end within the minute, whoever is first. At the end of the eleventh the save is a success.
            repeated.want("succeedsAfterMinutes", 1)
            fields["expiry"] = ".endOfBearer 11"
        elif repeated or once or tags == ["petrified"]:
            fields["expiry"] = ".never"
        else:
            raise Missing(f"onHit:{' and '.join(tags)}(no end)")
        ends = node.get("endsOn", [])
        if "holy_water" in ends:
            self.record.cut("ending an effect with Holy Water")
        if "target_takes_damage" in ends:
            fields["endsOn"] = "[.damaged]"
        later = []
        for n in node.get("whileItLasts", []):
            if n.kind == "damage" and n.get("at") == "target_turn_start" and (len(tags) == 1 or tags[0] == "grappled"):
                later.append(n)
            else:
                missing(n)
        fields["conditions"] = lst([f".{t}" for t in tags])
        if node.get("preventsHitPointRegain"):
            fields.update(unhealing(node, tags[0]))
        name = self.effect(fields)
        if "heldBy" in node:
            if self.place != "actions" or self.monster.number != len(self.monster.attacks):
                raise Missing("grapple:held by some of its limbs", "a grapple that is no hit")
            self.monster.grips.append(f"{{ by_ := {name}.id, most := some {held_by(node['heldBy'])} }}")
        if repeated or once:
            if self.ability is None:
                raise Missing("repeat:a save that nobody has made")
            roll = f"{{ op := .saveRoll .{self.ability} (.flat {self.dc}) }}"
            end = f".endEffect (.kind {name}.id) .target"
            (repeated or once).want("at", "target_turn_end", "target_next_turn_end")
            if repeated:
                self.forced(name, ".turnEnds", [roll, f"{{ op := {end}, guard := .saved }}"])
            else:
                then = [i for n in second for i in self.does(n)]
                # `if it is still Restrained`: who is immune to that makes no second save.
                self.forced(name, ".turnEnds", [roll, *then, f"{{ op := {end} }}"], [".has .restrained"] if tags == ["restrained"] else [])
        for n in later:
            # `While Poisoned`: who is immune to that takes no damage.
            self.forced(name, ".turnStarts", [f"{{ op := .damage [{self.packet(n)}] }}"], [f".has .{tags[0]}"])
        if "woken_by_action" in ends:
            n = number(self.monster, "action")
            self.out.defs.append(where(f"wake{n - 40} : ActionSpec", {
                "id": f"⟨{self.monster.ident(n)}⟩", "magic": ".mundane", "cost": "{ budget := { actions := 1 } }",
                "targeting": ".creatures 1 (others := true)", "targetRequires": f"[.hasEffect {name}.id]",
                "body": f"[{{ op := .endEffect (.kind {name}.id) .target }}]"}))
            self.out.actions.append(f"wake{n - 40}")
            self.out.verbs.append((f"srd-{self.record.word}.wake", "action", self.monster.ident(n)))
        done = [self.apply(name)]
        if "escapeDc" in node and self.guard is None:
            # Whoever is immune to the condition is not held, and the part of the body stays free.
            done = [done[0].removesuffix(" }") + ", guard := .if_ [.notTarget (.immune .grappled)] }"]
        if "with" in node:
            # "While Poisoned, the target has the Unconscious condition, which ends early if the target takes any damage."
            also = node["with"]
            other = self.effect({"expiry": fields["expiry"], "endsOn": "[.damaged]", "conditions": f"[.{also['condition']}]",
                                 "during": f"some {name}.id", "barsWith": f"some .{tags[0]}"})
            if also["endsOn"] != ["target_takes_damage"]:
                raise Missing("effect:a condition within another one that ends otherwise")
            done += [self.apply(other)] + (self.lying() if also["condition"] == "unconscious" else [])
        return done


# ---------------------------------------------------------------- on a hit

@maps("onHit", "ignored", "forced_movement", "conditions", "cannot_use", "next_attack_roll", "curse", "speed", "if_charged", "burning",
      "dies_at_zero", "damage_unless", "armor_corrodes", "attached", "if_dropped_to_zero", "slowed")
def on_hit(node, riders, after, monster):
    body = Setting(monster, "actions").does(node)
    if body:
        after.append((body, None))


@maps("onHit", "if_target_size_at_most")
def on_small(node, riders, after, monster):
    body = [i for n in node["effects"] for i in Setting(monster, "actions").does(n)]
    if body:
        after.append((body, node["maxCreatureSize"]))
    else:
        node["maxCreatureSize"]


@maps("onHit", "decrease_hit_point_maximum")
def on_drain(node, riders, after, monster):
    """The part of the blow with this type drains. The first type is the weapon's own, see `decrease_hit_point_maximum_by_damage_taken`."""
    drain(riders, node["byDamageOf"])


@maps("onHit", "save")
def on_save(node, riders, after, monster):
    if [n.kind for n in node["onSuccess"]] != ["none"]:
        [missing(n) for n in node["onSuccess"] if n.kind != "ignored"]
    if "exceptTags" in node:
        # "If the target isn't an elf": no sheet says it. The caller does, with `exempt`.
        if node["exceptTags"] != ["elf"]:
            raise Missing("target:a kind of creature that is no type")
        ignore(monster.record, "exempt", "no sheet says who is an elf: the caller says `exempt`")
    needs = [f".{word} {lst(['.' + t for t in node[key]])}" for key, word in (("onlyTypes", "ofType"), ("exceptTypes", "notOfType")) if key in node]
    ability, dc = node["ability"], monster.record.try_map("dc", node["dc"], None)
    at = Setting(monster, "actions", "notSaved", ability, node["dc"]["dc"])
    second = node.get("onSecondFail", [])
    body = [f"{{ op := .saveRoll .{ability} {dc} }}"] + [i for n in node["onFail"] for i in at.does(n, second)]
    if "byFiveOrMore" in node:
        worse = Setting(monster, "actions", "failedBy 5", ability, node["dc"]["dc"])
        body += [i for n in node["byFiveOrMore"] for i in worse.does(n)]
    base = f"Basic.onHit {monster.ident(monster.answers)} ⟨{monster.ident(0)}⟩ {len(monster.attacks)} {lst(body)}"
    more = {"targetRequires": lst(needs) if needs else None,
            "occasions": f"[[.attack {len(monster.attacks)}, .untold .exempt]]" if "exceptTags" in node else None}
    monster.out.reactions.append(struct(more, base) if any(more.values()) else base)
    monster.answers += 1


# ---------------------------------------------------------------- actions

def action(node, monster, entry, place, fields, name=None, word=None):
    """An action of the stat block with the price of its place. Notes it for a Multiattack or a legendary action that uses it."""
    record, out = node.record, monster.out
    if place not in BUDGET:
        raise Missing(f"procedure:{node.kind}({place})")
    marks, resource = limits(entry["resourceRefs"], monster)
    n = number(monster, "action")
    ident = monster.ident(n)
    needs = [f".hasFeature ⟨{monster.ident(0)}⟩"]
    if place == "legendaryActions":
        needs.append(".othersTurn")
        if node.get("oncePerRound"):
            marks = f"[{{ id := {ident}, scope := .round }}]" if marks is None else marks[:-1] + f", {{ id := {ident}, scope := .round }}]"
    budget = f"{BUDGET[place]} := 1" + (f", movement := {fields.pop('steps')}" if "steps" in fields else "")
    label = f"prose{n - 40}"
    out.defs.append(f"/-- {node['name']}. -/\n" + where(f"{label} : ActionSpec", {
        "id": f"⟨{ident}⟩", "magic": ".mundane", "requires": lst(needs), "cost": struct({"budget": f"{{ {budget} }}", "resource": resource, "marks": marks}),
        **fields}))
    out.actions.append(label)
    out.verbs.append((f"srd-{record.word}.{monster.word(node['name'])}", "legend" if place == "legendaryActions" else "action", ident))
    return label


AREAS = ("cone", "line", "sphere", "emanation", "cylinder", "own_space", "destination_space", "spaces_entered")


def targets(node, record):
    """(targeting, requirements), and what the save has to know about them."""
    everybody = node.want("count", "one", "each") == "each"
    needs = []
    if "maxCreatureSize" in node:
        needs.append(f".sizeUpTo .{node['maxCreatureSize']}")
    if "anyCondition" in node:
        if len(node["anyCondition"]) != 1 or "willing" in node:
            raise Missing("target:one of several conditions, or willing")
        needs.append(f".has .{node['anyCondition'][0]}")
    if "heldBySource" in node:
        raise Missing("target:who has a condition from this creature")
    for key in ("succeedingTags", "failingTypes"):
        if key in node:
            raise Missing(f"field:save_gate.{'autoSuccessIfTarget' if key == 'succeedingTags' else 'autoFailIfTarget'}")
    for key, word in (("onlyTypes", "ofType"), ("exceptTypes", "notOfType")):
        if key in node:
            needs.append(f".{word} {lst(['.' + t for t in node[key]])}")
    if "area" in node and node["area"].kind not in AREAS:
        raise Missing(f"area:{node['area'].kind}")
    for key in ("area", "withinFeet", "visible", "seesSource", "enemies", "orSelf"):
        if key in node:
            record.close(node[key])
            ignore(record, "targets", CHOSEN)
    return ".creatures everybody" if everybody else ".creatures 1", needs


@maps("procedure", "save_with_effects")
def save_with_effects(node, monster, entry, place):
    record = node.record
    who = node["targets"]
    targeting, needs = targets(who, record)
    ability, dc = node["ability"], node["dc"]
    flat = record.try_map("dc", dc, None)
    at = Setting(monster, place, "notSaved", ability, dc["dc"])
    steps = 0
    for n in node.get("first", []) + node.get("aside", []):
        if n.kind == "movement":
            n["mode"], n["feet"]
            steps += n.get("costFeet", 0) // 5
            ignore(record, "movement", PLACES)
        else:
            at.does(n)
    fails, success, always = node["onFail"], node["onSuccess"], node.get("inAnyCase", [])
    damage = [n for n in fails if n.kind == "damage"]
    drains = [n for n in fails + always if n.kind.startswith("decrease_hit_point_maximum")]
    half = any(n.kind == "half_damage" for n in success)
    for n in success:
        if n.kind == "half_damage":
            n.get("only")
        elif n.kind != "none":
            at.does(n)
    fields = {"targeting": targeting}
    if damage and not drains:
        fields["shared"] = lst([at.packet(n) for n in damage])
        body = [f"{{ op := .saveDamage .{ability} {flat}{'' if half else ' (half := false)'} }}"]
    else:
        body = [f"{{ op := .saveRoll .{ability} {flat} }}"]
    if drains:
        body.append(drained(at, damage, drains, half, targeting))
    second = node.get("onSecondFail", [])
    for n in fails:
        if n not in damage + drains:
            small = n.kind == "if_target_size_at_most" and SIZES.index(who.raw.get("maxCreatureSize", "gargantuan")) <= SIZES.index(n["maxCreatureSize"])
            for m in n["effects"] if small else [n]:
                body += at.does(m, second)
    for n in always:
        if n not in drains:
            body += Setting(monster, place).does(n)
    if who.get("unlessAffected"):
        needs.append(f".lacksEffect {at.first}.id")
    fields["targetRequires"] = lst(needs) if needs else None
    if steps:
        fields["steps"] = steps
    action(node, monster, entry, place, {**fields, "body": lst(body)})


SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"]


def drained(at, damage, drains, half, targeting):
    """The maximum goes down by the damage taken: that is a word of `Op.damage`, not of a roll that several share."""
    if targeting != ".creatures 1" or len(drains) != 1:
        raise Missing("effect:decrease_hit_point_maximum(several targets)")
    of = drains[0]["byDamageOf"] if "byDamageOf" in drains[0] else "all"
    packets = [at.packet(n) for n in damage]
    packets = [p.removesuffix(" }") + ", drains := true }" if of in ("all", n["damageType"]) else p for p, n in zip(packets, damage)]
    return f"{{ op := .damage {lst(packets)}{' (half := true)' if half else ''}{'' if half else ', guard := .notSaved'} }}"


@maps("procedure", "movement")
def movement(node, monster, entry, place):
    """Where a creature goes is up to the caller. It costs its price, and the movement that the jump spends."""
    steps = 0
    for n in node["steps"]:
        if n.kind == "ignored":
            ignore(node.record, n["why"], n["why"])
        elif n.kind != "movement":
            missing(n)
        else:
            n["says"]
            steps += n.get("costFeet", 0) // 5
    ignore(node.record, "movement", PLACES)
    action(node, monster, entry, place, {**({"steps": steps} if steps else {}), "targeting": ".self", "body": "[]"})


@maps("procedure", "area_damage")
def area_damage(node, monster, entry, place):
    besides(node)
    if any(n.kind != "damage" for n in node["effects"]):
        raise Missing("procedure:area_damage(more than damage)")
    node.record.close(node["area"])
    ignore(node.record, "targets", CHOSEN)
    at = Setting(monster, place)
    action(node, monster, entry, place, {"targeting": ".creatures everybody", "shared": lst([at.packet(n) for n in node["effects"]]), "body": "[{ op := .land false }]"})


@maps("procedure", "boon")
def boon(node, monster, entry, place):
    targeting, needs = targets(node["targets"], node.record)
    at, body, sums, expiry = Setting(monster, place), [], {}, None
    for n in node["effects"]:
        if n.kind == "temporary_hit_points":
            dice, sides, flat = printed_dice(n)
            body.append(f"{{ op := .gainTempHp (.dice (.flat {dice}) {sides})" + (f" [.flat {flat}]" if flat else "") + " }")
        elif n.kind == "roll_modifier" and n["of"] == "attack_rolls" and n["mode"] == "advantage":
            sums["attackModes"], expiry = "{ adv := 1 }", at.expiry(n["expiresAt"])
        elif n.kind == "armor_class":
            sums["acBonus"], expiry = n["change"], at.expiry(n["expiresAt"])
        else:
            missing(n)
    if sums:
        body.append(at.apply(at.effect({"contribution": struct(sums), "expiry": expiry})))
    action(node, monster, entry, place, {"targeting": targeting, "body": lst(body)})


@maps("procedure", "standard_actions")
def standard_actions(node, monster, entry, place):
    if not node["all"]:
        raise Missing(f"procedure:standard_actions({place})")
    found = bodies(node["actions"], node.record, monster.out)
    if len(found) != len(node["actions"]):
        raise Missing("standard action:hide")
    action(node, monster, entry, place, {"targeting": ".self", "body": lst([b[1:-1] for _, b in found])})


def besides(node):
    for n in node.get("besides", []):
        if n.kind == "movement":
            n["says"]
            if "costFeet" in n:
                raise Missing("procedure:movement with a price beside something else")
            ignore(node.record, "movement", PLACES)
        elif n.kind == "only_after":
            raise Missing("trigger:after damage to a creature that is Bloodied")
        else:
            missing(n)


# ---------------------------------------------------------------- what refers to other actions

def derived(monster, term, place, name, doc, marks=(), attack=None, price="1", verb=None, cost=None):
    """The action `term` for another price."""
    n = number(monster, "action")
    ident = monster.ident(n)
    old = f"(({term}).cost)"
    if place == "legendaryActions":
        budget, needs = "{ legendary := 1 }", f"({term}).requires ++ [.othersTurn]"
    else:
        budget, needs = f"{{ attacksLeft := {price} }}", None
    more = f" ++ [{', '.join(m.replace('§', str(ident)) for m in marks)}]" if marks else None
    label = f"{name}{n - 40}"
    monster.out.defs.append(f"/-- {doc} -/\ndef {label} : ActionSpec :=\n  " + struct({
        "id": f"⟨{ident}⟩", "requires": needs, "attack": f"some {attack}" if attack is not None else None,
        "cost": f"{{ {old} with budget := {budget}" + (f", marks := {old}.marks{more}" if more else "") + " }"}, term))
    monster.out.actions.append(label)
    monster.out.verbs.append((verb, "legend" if place == "legendaryActions" else "action", ident))
    return label


def terms_of(monster, ordinal):
    """[(what it is called, Lean term, scenario word)] of the actions of entry `ordinal` that are no attacks, all spells for Spellcasting."""
    raw = next(e for e in monster.record.raw["statBlock"]["actions"] if e["procedureOrdinal"] == ordinal)
    name = raw.get("name") or raw["procedure"]["name"]
    kind = raw.get("procedure", {}).get("kind")
    if kind is None:
        raise Missing(f"multiattack:a use of {name}, which has no translation")
    if kind == "spellcasting":
        spells = [s["spellId"] for g in raw["procedure"]["groups"] for s in g["spells"]]
        return [t for s in dict.fromkeys(spells) for t in spell_terms(monster, s)]
    word = f"srd-{monster.record.word}.{monster.word(name)}"
    found = [(name, t, word) for t in named_terms(monster, word)]
    if not found:
        raise Missing(f"multiattack:a use of {name}, which has no translation")
    return found


def named_terms(monster, word):
    """The Lean terms of the actions with this scenario word."""
    out = monster.out
    idents = [i for w, sort, i in out.verbs if w == word and sort == "action"]
    terms = []
    for i in idents:
        for d in out.defs:
            lines = d.split("\n")
            head = next((l for l in lines if l.startswith("def ")), "")
            if head.endswith(": ActionSpec where") and f"  id := ⟨{i}⟩" in lines:
                terms.append(head.split()[1])
        terms += [a for a in out.actions if f".innate {i} " in a]
    return terms


def spell_terms(monster, spell, level=None):
    """The spells of its list, as `kinds/procedure_spellcasting.py` has written them."""
    base = f"srd-{monster.record.word}.{spell.replace('_', '-')}"
    words = dict.fromkeys(w for w, sort, _ in monster.out.verbs if sort == "action" and (w == base or w.startswith(base + "/")))
    listed = [s for e in monster.record.raw["statBlock"].get("actions", []) if e.get("procedure", {}).get("kind") == "spellcasting"
              for g in e["procedure"]["groups"] for s in g["spells"] if s["spellId"] == spell]
    if not listed:
        raise Missing(f"cast:{spell}, which is not on its list")
    if level is not None and listed[0].get("castAtLevel") != level:
        raise Missing(f"cast:{spell} at another level than on its list", f"{level}, and the list says {listed[0].get('castAtLevel')}")
    return [(spell, t, w) for w in words for t in named_terms(monster, w)]


@maps("procedure", "multiattack_with_options")
def multiattack_with_options(node, monster, entry, place):
    """The attacks that a Multiattack owes are named by number. What is no attack gets a number too: that of an attack which nobody can make
    (`limited`), so it can be used in the place of an attack, or besides them, and no attack can be made in its place."""
    record = node.record
    node["name"]
    if "alternatives" in node:
        raise Missing("multiattack:a choice between two sets of attacks")
    names = {e["procedureOrdinal"]: e.get("name") or e["procedure"]["name"] for e in record.raw["statBlock"]["actions"]}
    owed = []
    for d in node["dispatches"]:
        options = d.get("procedureOrdinals") or [d["procedureOrdinal"]]
        have = [monster.ordinals[o] for o in options if o in monster.ordinals]
        if not have:
            raise Missing(f"multiattack:an attack without a translation ({names[options[0]]})")
        for o in options:
            if o not in monster.ordinals:
                record.cut(f"Multiattack: {names[o]}, which has no translation")
        owed += [list(have) for _ in range(record.number(d["count"]))]
    if not owed:
        raise Missing("multiattack:no attack")

    def number_of(found, price="1"):
        """A number for these actions, which are options for one another."""
        k = len(monster.attacks)
        label = found[0][0]
        monster.attacks.append((f"no attack, but the number of {label} in the Multiattack", {
            "diceCount": 0, "diceSides": 1, "ability": ".str", "damageType": ".bludgeoning", "toHit": "some 0", "flat": "some 0", "limited": "true"}, []))
        for what, term, word in found:
            derived(monster, term, "multi", "owed", f"{what}, as a part of the Multiattack.", attack=k, price=price, verb=word + "-again")
        return k

    def options_of(items, needed):
        """Numbers for the items that have a translation. The others are cut, because nobody has to choose them."""
        numbers, lost = [], []
        for o in items:
            try:
                if isinstance(o, int):
                    if o in monster.ordinals:
                        numbers.append(monster.ordinals[o])
                        continue
                    found = terms_of(monster, o)
                    what = names[o]
                else:
                    what = o["spellId"]
                    found = spell_terms(monster, what, o.get("castAtLevel"))
                if not found:
                    raise Missing(f"multiattack:a use of {what}, which has no translation")
                numbers.append(number_of(found, needed))
            except Missing as e:
                lost.append(e)
        return numbers, lost

    for u in node.get("uses", []):
        items = u["ordinals"] if "ordinals" in u else [s for s in u["spells"]]
        numbers, lost = options_of(items, "1")
        if not numbers and not u.get("optional"):
            raise lost[0]
        for e in lost:
            record.cut("Multiattack: " + e.what.removeprefix("multiattack:"))
        if numbers:
            owed.append(numbers)
    for r in node.get("replacements", []):
        n = r.want("attacks", 1, 2, "any")
        attack = monster.ordinals.get(r["attack"]) if "attack" in r else None
        places = [l for l in owed if attack in l] if attack is not None else [l for l in owed]
        if n != "any":
            if attack is None and any(l != owed[0] for l in owed):
                raise Missing("multiattack:one of several different attacks is replaced")
            places = places[-1:]       # the last one: `settleOwed` takes the first that fits
        items = [o["ordinal"] if "ordinal" in o else o["spell"] for o in r["with"]]
        numbers, lost = options_of(items, "2" if n == 2 else "1")
        for e in lost:
            record.cut("Multiattack: " + e.what.removeprefix("multiattack:"))
        for l in places:
            l += numbers
    monster.multiattack = lst([lst([str(n) for n in l]) for l in owed])


# ---------------------------------------------------------------- legendary actions, casting

def legendary_actions(node, monster):
    """`record_statBlock` calls this. What is still text is cut."""
    record = node.record
    if all(e.raw["kind"] == "textOnly" for e in node["entries"]):
        record.cut("legendary actions (text only)")
        record.close(node)
        return
    uses = node["uses"]
    if uses.kind == "lair_bonus":
        monster.legendary = uses["usesOutsideLair"]
        record.cut(f"{uses['additionalUsesInLair']} more legendary action in the lair")
    elif uses.kind == "fixed":
        monster.legendary = uses["uses"]
    else:
        raise Missing(f"legendary:{uses.kind}")
    for e in node["entries"]:
        if e.kind == "textOnly":
            record.cut(f"legendaryActions: {e['name']} (text only)")
            record.close(e)
        else:
            e["procedureOrdinal"]
            e["resourceRefs"].kind
            record.map("procedure", e["procedure"], monster, e, "legendaryActions")


def round_mark(node):
    return ["{ id := §, scope := .round }"] if node.get("oncePerRound") else []


@maps("procedure", "make_attack")
def make_attack(node, monster, entry, place):
    besides(node)
    if place != "legendaryActions":
        raise Missing(f"procedure:make_attack({place})")
    names = {e["procedureOrdinal"]: e.get("name") or e["procedure"]["name"] for e in node.record.raw["statBlock"]["actions"]}
    marks, options = round_mark(node), node["ordinals"]
    have = [o for o in options if o in monster.ordinals]
    if not have:
        raise Missing(f"multiattack:an attack without a translation ({names[options[0]]})")
    if marks and len(have) > 1:
        raise Missing("legendary:one mark for two attacks")
    for o in options:
        if o not in have:
            node.record.cut(f"{node['name']}: {names[o]}, which has no translation")
            continue
        k = monster.ordinals[o]
        if "limited" in monster.attacks[k][1]:
            raise Missing("legendary:an attack with limited uses")
        n = number(monster, "action")
        ident, label = monster.ident(n), f"legend{n - 40}"
        limit = " " + lst(marks).replace("§", str(ident)) if marks else ""
        monster.out.defs.append(f"/-- {node['name']}: one {names[o]} attack. -/\ndef {label} : ActionSpec :=\n  "
                                f"{{ Basic.legendary {ident} {k}{limit} with requires := [.hasFeature ⟨{monster.ident(0)}⟩, .othersTurn] }}")
        monster.out.actions.append(label)
        word = f"srd-{node.record.word}.{monster.word(node['name'])}"
        monster.out.verbs.append((word if o == have[0] else f"{word}/{monster.word(names[o])}", "legend", ident))


@maps("procedure", "use_action")
def use_action(node, monster, entry, place):
    besides(node)
    if place != "legendaryActions":
        raise Missing(f"procedure:use_action({place})")
    found = terms_of(monster, node["ordinal"])
    if len(found) != 1:
        raise Missing("procedure:use_action(several)")
    derived(monster, found[0][1], place, "legend", f"{node['name']}: it uses {found[0][0]}.", round_mark(node),
            verb=f"srd-{node.record.word}.{monster.word(node['name'])}")


@maps("procedure", "cast")
def cast(node, monster, entry, place):
    """A spell for the price of the entry. Its numbers are those of the sheet, or it brings them."""
    record, out = node.record, monster.out
    besides(node)
    node["name"]
    monster.silent = bool(node.get("noComponents"))
    if "ability" in node:
        for key, value in (("ability", f".{node['ability']}"), ("saveDc", f"some {node['spellSaveDc']}" if "spellSaveDc" in node else None)):
            if value and monster.casting.setdefault(key, value) != value:
                raise Missing("procedure:spellcasting(two sets of numbers)")
    if "ability" not in monster.casting:
        raise Missing("procedure:spellcasting(no numbers)")
    ability = monster.casting["ability"].removeprefix(".")
    refs = entry["resourceRefs"]
    marks, pool = limits(refs, monster)
    if node.get("asReaction"):
        return reaction_spells(node, monster, ability, place, pool and pool.split(",")[0].replace("some (", "some "))
    if place not in BUDGET:
        raise Missing(f"procedure:cast({place})")
    limit = refs["ordinals"][0] if pool else None
    lost = []
    for s in node["spells"]:
        before = len(out.actions)
        record_cuts = list(record.cuts)
        entry_(s, limit, monster, BUDGET[place], ability)
        if len(out.actions) == before:
            record.cuts[:] = record_cuts
            lost.append(s["spellId"])
            continue
        extra = [m.strip("[]") for m in [marks] if m]
        for i in range(before, len(out.actions)):
            ident = out.innate[i - before - (len(out.actions) - before)]
            term, changes = out.actions[i], {}
            if place == "legendaryActions":
                changes["requires"] = f"({term}).requires ++ [.othersTurn]"
                if node.get("oncePerRound"):
                    extra = extra[:1 if marks else 0] + [f"{{ id := {out.innate[before - len(out.actions)]}, scope := .round }}"]
            if extra:
                changes["cost"] = f"{{ ({term}).cost with marks := ({term}).cost.marks ++ [{', '.join(extra)}] }}"
            if node.get("onSelf"):
                changes["targeting"] = ".self"
            if changes:
                k = number(monster, "cast")
                out.defs.append(f"/-- {node['name']}. -/\ndef cast{k - 40} : ActionSpec :=\n  " + struct(changes, term))
                out.actions[i] = f"cast{k - 40}"
        verbs = out.verbs[-(len(out.actions) - before):]
        if place == "legendaryActions":
            out.verbs[-len(verbs):] = [(w.replace(f"srd-{record.word}.", f"srd-{record.word}.{monster.word(node['name'])}."), "legend", i) for w, _, i in verbs]
    if len(lost) == len(node["spells"]):
        raise Missing(f"cast:{lost[0]}, which has no translation")
    for s in lost:
        record.cut(f"{node['name']}: casting {s}, which has no translation")


def reaction_spells(node, monster, ability, place, pool):
    """Counterspell or Shield, for the uses of the entry."""
    record, out = node.record, monster.out
    if place != "reactions":
        raise Missing(f"procedure:cast as a Reaction({place})")
    lost = []
    for s in node["spells"]:
        spell = s["spellId"]
        got = Captured(record, spell, None)
        got.casting_name, got.word = "action", None
        sub = Record(record.library[spell], record.ids, record.ignore_list, record.library)
        sub.map("record", sub.node, got)
        sub.audit()
        if sub.missing or GAPS.get(spell, {}).get("blocks") or not got.rules or not got.rules[0].reaction:
            lost.append(spell)
            continue
        rule = got.rules[0]
        for c in sub.cuts + GAPS.get(spell, {}).get("cuts", []):
            record.cut(f"{spell}: {c}")
        module = f"Dnd.Content.{camel(spell)}"
        out.imports.add(module)
        for v, (a, w, x) in enumerate(rule.variants or [(None, None, None)]):
            if a not in (None, ability):
                continue
            args = "".join(f" {t}" for t in [str(v) if rule.variants else None, f".{a}" if a else None, x] if t)
            ident = monster.ident(number(monster, "reaction"))
            out.reactions.append(f"({module}.reaction{args}).innate {ident} ⟨{monster.ident(0)}⟩ ({pool or 'none'})".replace(f"({module}.reaction)", f"{module}.reaction"))
            for k in range(len(rule.effects)):
                out.borrow(f"{module}.{rule.effect_text(k, v, a, x)}")
            out.verbs.append((f"srd-{record.word}.{spell.replace('_', '-')}" + (f"/{w}" if w else ""), "reaction", ident))
    if lost:
        raise Missing(f"cast:{lost[0]}, which has no translation")


@maps("procedure", "reaction")
def reaction(node, monster, entry, place):
    """What is answered, and with what."""
    record, when, does = node.record, node["trigger"], node["response"]
    kinds = [n.kind for n in does]
    if place != "reactions" or (when.kind, kinds) not in ANSWERS:
        raise Missing(f"reaction:{'+'.join(kinds)}")
    marks, resource = limits(entry["resourceRefs"], monster)
    fields = {"trigger": ".attackHit", "role": ".target", "requires": f"[.hasFeature ⟨{monster.ident(0)}⟩]", "aim": ".self",
              "cost": struct({"budget": "{ reactions := 1 }", "resource": resource, "marks": marks})}
    if kinds == ["ac_against_the_attack"]:
        # Parry: the attack that has hit has so much less, and may miss.
        when["melee"], when["whileHoldingWeapon"]
        ignore(record, "whileHoldingWeapon", "objects are not part of the model: the caller says `no-…` if it holds no weapon")
        fields.update(melee="true", body=f"[{{ op := .adjust .lower (.dice (.flat 0) 1) [.flat {does[0]['amount']}] }}]")
    elif kinds == ["reduce_damage", "may_redirect"]:
        dice, sides, flat = printed_dice(does[0])
        when["ranged"]
        record.cut(f"{node['name']}: redirecting the attack")
        record.close(does[1])
        fields.update(occasions=f"[[.withTag .ranged, .deals {lst(['.' + t for t in when['damageTypes']])}]]",
                      body=f"[{{ op := .adjust .lessen (.dice (.flat {dice}) {sides}) [.flat {flat}] }}]")
    elif kinds == ["add_to_roll"]:
        when["withinFeet"]
        ignore(record, "targets", CHOSEN)
        record.cut(f"{node['name']}: for an ability check, and for a save before it is known to have failed")
        fields.update(trigger=".saveFailed", role=".anyone", body=f"[{{ op := .adjust .raise (.dice (.flat 0) 1) [.flat {does[0]['amount']}] }}]")
    else:
        save = does[0]
        when["withinFeet"], when["seesSource"], save["targets"]["count"], save["targets"]["triggering"]
        ignore(record, "targets", CHOSEN)
        at = Setting(monster, place, "notSaved", save["ability"], save["dc"]["dc"])
        body = [f"{{ op := .saveRoll .{save['ability']} {record.try_map('dc', save['dc'], None)} }}"] + [i for n in save["onFail"] for i in at.does(n)]
        for n in save["onSuccess"]:
            if n.kind == "immune_to_this_source":
                n["hours"]
                proof = at.effect({"expiry": ".never", "perSource": "true"})
                body.append(f"{{ op := .applyEffect {proof} .target, guard := .saved }}")
                fields["unless_"] = f"some {proof}.id"
            elif n.kind != "none":
                missing(n)
        fields.update(trigger=".turnStarts", role=".other", aim=".target", body=lst(body))
    n = number(monster, "reaction")
    ident, label = monster.ident(n), f"answer{n - 40}"
    monster.out.defs.append(f"/-- {node['name']}. -/\n" + where(f"{label} : ReactionSpec", {"id": f"⟨{ident}⟩", "magic": ".mundane", **fields}))
    monster.out.reactions.append(label)
    monster.out.verbs.append((f"srd-{record.word}.{monster.word(node['name'])}", "reaction", ident))


ANSWERS = [("hit_by_attack_roll", ["ac_against_the_attack"]), ("hit_by_attack_roll", ["reduce_damage", "may_redirect"]),
           ("makes_ability_check_or_saving_throw", ["add_to_roll"]), ("creature_starts_turn", ["save"])]


@maps("procedure", "attack_roll_against_the_held")
def attack_against_the_held(node, monster, entry, place):
    """`with Advantage if the target is Grappled by it`. `Passive.holds` says that of all attacks of a creature, so it has to have only this one."""
    if node["advantageWhen"].kind != "target_grappled_by_source":
        raise Missing("attack:Advantage of one attack only, under a condition")
    node["reachFeet"]
    ignore(node.record, "targets", CHOSEN)
    attack_roll(node, monster, entry, place)
    edge(monster, SAYS["target_is_grappled_by_source"])
