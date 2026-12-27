"""Entering an area, ending a turn there, or the area moving onto somebody. The caller says who is inside."""
from core import Missing, maps
from kinds import later
from lean import lst, struct
from rule import Duration, Eff


def usage(op, rule):
    """The mark that says that a creature has had its share of this turn."""
    if "usageLimit" not in op:
        return None
    limit = op["usageLimit"]
    if limit.kind != "once_per_turn":
        raise Missing(f"zone:{limit.kind}")
    limit.get("limitGroup")
    return f"{{ id := {rule.record.base + rule.block + 1} }}"


def optional(op):
    """"You can force that creature to make a save". The caller says whom the caster forces, with the word `into`, so
    nobody is asked again."""
    e = op["effect"]
    if e.kind == "save_gate" and "targetVisibility" in e:
        e.want("targetVisibility", "caster_can_see")
        e.record.ignored["zone.targetVisibility"] = "sight is a caller fact: the caller names the creatures that are affected"
    if e.kind != "save_gate" or "saveApplication" not in e:
        return False
    if e["saveApplication"].kind != "caster_may_force_target_save":
        raise Missing("field:save_gate.saveApplication")
    return True


def zone(trigger, op, place, name, when, fact):
    rule, record = place.rule, trigger.record
    trigger.get("requiresVisibleCreature")  # sight is a caller fact
    if optional(op):
        fact = ".enters"
    trigger.get("distanceFeet")  # what "inside" means is for the caller
    mark = usage(op, rule)
    done = later.phase(op["effect"], rule, single=True)
    if not done:
        return
    rule.anchored = True
    body = ([f"{{ op := .mark {mark} .target }}"] if mark else []) + done[2]
    if when == ".turnStarts" and any(".endConcentration .target" in i for i in body):
        # Nothing that comes by itself at the start of a turn may send somebody away (`startsWF`), and with a Concentration its summoned
        # creatures go. What is about all those inside waits for a roll first, and of them only one has its turn.
        record.cut("the caster in its own area")
        rule.derived.append((name, "ReactionSpec", {
            "magic": rule.after_magic, "trigger": when, "role": ".anyone", "requires": f"[.hasEffect §0§.id]",
            "aim": f".each (.told ({fact} §0§.id))", "eachRequires": f"[.ownTurn{f', .unmarked {mark}' if mark else ''}]", "forced": "true", "body": lst(body)}))
        rule.facts.append(("in", fact))
        return
    rule.derived.append((name, "ReactionSpec", {
        "magic": rule.after_magic, "trigger": when, "role": ".anyone", "requires": "[.hasEffect §0§.id]",
        "targetRequires": f"[.unmarked {mark}]" if mark else None, "occasions": f"[[.told ({fact} §0§.id)]]",
        "aim": ".target", "forced": "true", "body": lst(body)}))
    rule.facts.append(("in" if fact == ".inside" else "into", fact))


@maps("operation", "on_creature_enters_area", "on_creature_enters_distance_of_spatial_manifestation")
def on_creature_enters_area(trigger, op, place):
    zone(trigger, op, place, "onEntry", "(.announced stepTag)", ".enters")


@maps("operation", "on_creature_moves")
def on_creature_moves(trigger, op, place):
    """"It takes 2d4 Piercing damage for every 5 feet it travels" into or within the area: at each step."""
    trigger.want("perFeet", 5)
    rule = place.rule
    done = later.phase(op["effect"], rule, single=True)
    if not done:
        return
    rule.anchored = True
    rule.derived.append(("onStep", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": "(.announced stepTag)", "role": ".anyone", "requires": "[.hasEffect §0§.id]",
        "occasions": "[[.told (.enters §0§.id)], [.told (.inside §0§.id)]]", "aim": ".target", "forced": "true", "body": lst(done[2])}))
    rule.facts += [("in", ".inside"), ("into", ".enters")]


@maps("operation", "on_creature_ends_turn_in_area", "on_creature_ends_turn_within_distance_of_area",
      "on_creature_ends_turn_within_distance_of_spatial_manifestation")
def on_creature_ends_turn_in_area(trigger, op, place):
    zone(trigger, op, place, "atEnd", ".turnEnds", ".inside")


@maps("operation", "on_area_moves_into_creature_space")
def on_area_moves_into_creature_space(trigger, op, place):
    """The action that moves the area, with the creatures that it reaches as its targets."""
    rule = place.rule
    if rule.move is None and not getattr(place, "moves", None):
        raise Missing("zone:an area that moves by itself")
    if rule.move is None:
        return moves_itself(trigger, op, place)
    mark = usage(op, rule)
    done = later.phase(op["effect"], rule, single=True)
    if done:
        n = later.LATER.get(trigger.record.id, {}).get("targets")
        body = ([f"{{ op := .mark {mark} .target }}"] if mark else []) + done[2]
        later.add_action(rule, "moveOnto", rule.move[0], (f".creatures {n or 'everybody'}", [], body), rule.move[1],
                         [f".unmarked {mark}"] if mark else [])


@maps("operation", "on_creature_starts_turn_in_area")
def on_creature_starts_turn_in_area(trigger, op, place):
    zone(trigger, op, place, "atStart", ".turnStarts", ".inside")


@maps("operation", "on_caster_moves_on_turn")
def on_caster_moves_on_turn(trigger, op, place):
    """The place moves together with the caster, at no price."""
    if op["effect"].kind != "reposition_attachment":
        raise Missing("operation:on_caster_moves_on_turn")
    op["effect"].get("maxMoveFeet"), op["effect"].get("destination")
    later.is_move(op["effect"])
    place.follows = True


@maps("operation", "on_spatial_manifestation_moves_within_distance_of_creature")
def on_spatial_manifestation_moves(trigger, op, place):
    """It moves when the caster does. With that step the caller names the creatures that it reaches and that the caster
    forces to save, so there is nothing left to ask."""
    rule = place.rule
    trigger.get("requiresVisibleCreature"), trigger.get("distanceFeet")
    if not getattr(place, "follows", False):
        raise Missing("zone:an area that moves by itself")
    mark = usage(op, rule)
    optional(op)
    done = later.phase(op["effect"], rule, single=True)
    if done:
        rule.anchored = True
        rule.derived.append(("onMove", "ReactionSpec", {
            "magic": rule.after_magic, "trigger": "(.announced stepTag)", "role": ".target", "requires": "[.hasEffect §0§.id]",
            "eachRequires": f"[.unmarked {mark}]" if mark else None, "aim": ".each (.told (.enters §0§.id))",
            "forced": "true",
            "body": lst(([f"{{ op := .mark {mark} .target }}"] if mark else []) + done[2])}))
        rule.facts.append(("into", ".enters"))


def moves_itself(trigger, op, place):
    """The area moves without an action: at the start of a turn of the caster, or together with the caster. The caller says
    with that step, or with the end of the turn before, into whose space it comes."""
    rule = place.rule
    mark = usage(op, rule)
    optional(op)          # whom the caster forces the caller says with that step
    done = later.phase(op["effect"], rule, single=True)
    if not done:
        return
    rule.anchored = True
    rule.derived.append(("onMove", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": place.moves, "role": ".target", "requires": "[.hasEffect §0§.id]",
        "eachRequires": f"[.unmarked {mark}]" if mark else None, "aim": ".each (.told (.enters §0§.id))",
        "forced": "true", "body": lst(([f"{{ op := .mark {mark} .target }}"] if mark else []) + done[2])}))
    rule.facts.append(("into", ".enters"))


def slower(op, place):
    """The Speed inside the area. The effect lies on a creature from the start of its turn or its first step inside until it
    steps out or its turn ends. Nobody moves at any other time."""
    e, rule = op["effect"], place.rule
    if (e["numerator"], e["denominator"]) != (1, 2):
        raise Missing("effect:set_speed_ratio(value)")
    eff = Eff(Duration(".endOfTurn"))
    eff.speed["halved"], eff.fixed = "true", True
    rule.effects.append((eff, "slowed"))
    rule.anchored = True
    k = len(rule.effects)       # the effect on the caster comes first
    here = "[.told (.inside §0§.id)]"
    for name, when, body, more in (
            ("slowStart", ".turnStarts", f".applyEffect §{k}§ .target", {"occasions": f"[{here}]"}),
            ("slowStep", "(.announced stepTag)", f".applyEffect §{k}§ .target", {"occasions": f"[{here}, [.told (.enters §0§.id)]]"}),
            ("slowOut", "(.announced stepTag)", f".endEffect (.kind §{k}§.id) .target",
             {"occasions": "[[.untold (.inside §0§.id), .untold (.enters §0§.id)]]", "targetRequires": f"[.hasEffect §{k}§.id]"})):
        rule.derived.append((name, "ReactionSpec", {
            "magic": rule.after_magic, "trigger": when, "role": ".anyone", "requires": "[.hasEffect §0§.id]", "aim": ".target",
            "forced": "true", "body": f"[{{ op := {body} }}]", **more}))
    rule.facts += [("in", ".inside"), ("into", ".enters")]
