"""What a creature has to do in its turn. The effects keep it from doing anything else. Where it goes and whom it attacks is for the
table."""
from core import Missing, maps
from rule import Duration, Eff


@maps("effect", "compelled_target_next_turn")
def command(node, place):
    """Command. The caster chooses the word when it casts the spell: a rule for each word that takes nothing but the turn away."""
    node.want("execution", "target_next_turn")
    options, record = node["options"], node.record
    record.close(options)
    for word in options.raw:
        if word not in WORDS:
            record.cut(f"the command {word}")
    eff = Eff(Duration(".endOfBearer 1"))
    eff.put("bars", ".action", ".bonusAction", ".movement")
    place.lasting(eff)
    if place.rule.mode == "grovel":
        # "The target has the Prone condition and then ends its turn."
        eff.answers.append(("falls", {"trigger": ".turnStarts", "role": ".target", "body": "[{ op := .applyEffect prone .target }]"}))
    elif place.rule.mode != "halt" or options.raw["halt"] != {"action": "none", "bonusAction": "none", "duration": "target_turn", "movement": "none"}:
        raise Missing("effect:compelled_target_next_turn(halt)")


WORDS = ("grovel", "halt")


@maps("effect", "roll_turn_behavior")
def confusion(node, place):
    rule, roll = place.rule, node["roll"]
    node.want("timing", "start_of_target_turn")
    table = [(b["fromRoll"], b["behavior"]) for b in node["behaviors"]]
    means = {"move_in_rolled_direction": "wanders", "no_movement_or_action": "still", "one_melee_attack_against_random_creature": "lashes", "target_chooses": None}
    if roll["dice"] != 1 or [w for _, w in table if w not in means]:
        raise Missing("effect:roll_turn_behavior")
    for b in node["behaviors"]:
        if "directionRoll" in b:
            node.record.close(b["directionRoll"])
            b["directions"]
            node.record.ignored["roll_turn_behavior.directionRoll"] = "the caller moves the creature"
    ends = [a - 1 for a, _ in table[1:]] + [roll["dieSize"]]
    rows = ", ".join(f"({a}, {b}, Erratic.{means[w]})" for (a, w), b in zip(table, ends) if means[w])
    rule.modules.add("Dnd.Features.Erratic")
    rule.borrows |= {f"Erratic.{k}" for k in means.values() if k}
    place.effect("confused").answers.append(("behaves", {
        "trigger": ".turnStarts", "role": ".target", "body": f"Erratic.behaves {roll['dieSize']} .always [{rows}]"}))


@maps("effect", "forced_reaction_movement")
def flee(node, place):
    node.want("cost", "target_reaction_if_available"), node.want("unavailable", "no_movement")
    [node[k] for k in ("direction", "distance", "route")]
    node.record.ignored["forced_reaction_movement.route"] = "the caller moves the creature"
    node.record.cut("Opportunity Attacks against the creature that has to flee")
    place.op(".forfeit { reactions := 1 }")
