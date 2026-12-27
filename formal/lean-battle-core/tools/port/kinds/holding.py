"""One creature that hangs on another one: what it does to it while it does, and how it is taken off."""
from kinds.traits_text import forced
from lean import lst, where


def share(monster, effect):
    """"It halves the damage it takes (round down), and the target takes the same amount of damage." Nobody can decline it."""
    ident = monster.ident(59)
    monster.out.defs.append("/-- What it takes it shares with whoever it hangs on. -/\n" + where("shares : ReactionSpec", {
        "id": f"⟨{ident}⟩", "magic": ".mundane", "trigger": ".wouldTake", "role": ".target", "requires": f"[.hasFeature ⟨{monster.ident(0)}⟩]",
        "aim": f".bearer {effect}.id", "compulsory": "true", "cost": "{ budget := { extras := 1 } }", "body": "[{ op := .deed (.split false) }]"}))
    monster.out.reactions.append("shares")
    monster.out.verbs.append((f"srd-{monster.record.word}.share", "reaction", ident))


def choke(monster, effect):
    """SRD "Suffocation [Hazard]": "When a creature runs out of breath or is choking, it gains 1 Exhaustion level at the end of each of its turns. When it
    can breathe again, it removes all levels of Exhaustion it gained from suffocating." SRD "Exhaustion": "You die if your Exhaustion level is 6."
    Gives the instructions that come before `effect` lies on the target: what is left of an earlier time is gone."""
    out = monster.out
    ident = monster.ident(39)
    out.defs.append("/-- A level of Exhaustion from suffocating. -/\n" + where("choking : EffectKind", {
        "id": f"⟨{ident}⟩", "expiry": ".never", "conditions": "[.exhaustion]", "speed": "{ plus := -1 }", "stacks": "true", "clinging": "true",
        "barsWith": "some .exhaustion", "during": f"some {effect}.id"}))
    out.effects.append("choking")
    out.effect_names[str(ident)] = []
    forced(monster, "Suffocation", {"trigger": ".turnEnds", "role": ".target", "requires": [f".hasEffect {effect}.id", ".unlike (.immune .exhaustion)"],
                                    "aim": ".self", "onBehalf": f"some {effect}.id",
                                    "body": ["{ op := .applyEffect choking .target }", "{ op := .deed .slay, guard := .target [.bearsTimes choking.id 6] }"]}, whoever=True)
    return ["{ op := .endEffect (.kind choking.id) .target }"], "choking"


def comes_off(monster, node, name, others=()):
    """The ways to end it: an action of the target or of somebody near, with a check or without, and 5 feet of its own movement."""
    out, own, word = monster.out, monster.ident(0), f"srd-{monster.record.word}"
    ids = [f"{e}.id" for e in (name, *others)]
    action, feet = node["action"], node["sourceMovementFeet"]
    who = action.want("actor", "target", "target_or_creature_within_5_feet")
    body = [f"{{ op := .deed (.detach {lst(ids)}) }}"]
    if "check" in action:
        check = action["check"]
        body = [f"{{ op := .test .source [.check .{check['ability']} (some .{check['skill']})] (.dc (.flat {check['dc']})) }}",
                body[0].removesuffix(" }") + ", guard := .saved }"]
    near = who != "target"
    out.actions.append(f"{{ id := ⟨{monster.ident(56)}⟩, magic := .mundane, requires := [{'' if near else f'.hasEffect {name}.id'}], cost := {{ budget := {{ actions := 1 }} }}, "
                       + (f"targeting := .creatures 1, targetRequires := [.hasEffect {name}.id]" if near else "targeting := .self") + f", body := {lst(body)} }}")
    out.actions.append(f"{{ id := ⟨{monster.ident(57)}⟩, magic := .mundane, requires := [.hasFeature ⟨{own}⟩], cost := {{ budget := {{ movement := {feet // 5} }} }}, "
                       f"targeting := .creatures 1 (others := true), targetRequires := [.hasEffect {name}.id], "
                       f"body := {lst([f'{{ op := .deed (.release (.kind {i})) }}' for i in ids])} }}")
    out.verbs += [(f"{word}.take-off", "action", monster.ident(56)), (f"{word}.let-go", "action", monster.ident(57))]
