"""Mirror Image: duplicates that are hit instead of the caster."""
from core import Missing, maps
from lean import lst
from rule import Eff

NAMES = ["one", "two", "three"]


@maps("family", "passive_hit_intercept")
def passive_hit_intercept(node, rule):
    record, pool = node.record, node["duplicatePool"]
    if node["attachment"].kind != "self" or pool["count"] != 3 or pool["dicePerRemainingDuplicate"] != 1:
        raise Missing("family:passive_hit_intercept(pool)")
    pool.want("endsWhen", "all_duplicates_destroyed"), pool.want("onFailure", "caster_hit_normally")
    pool.want("onHit", "duplicate_hit_instead_and_destroyed"), pool.want("ignoresOtherDamageAndEffects", True)
    if set(pool["unaffectedBy"]) != {"blinded", "blindsight", "truesight"}:
        raise Missing("family:passive_hit_intercept(unaffectedBy)")
    record.ignored["mirror_image:blindsight"] = "the caller says so of the caster (`exempt`): senses are not on the sheet"
    sides, least = pool["dieSize"], pool["successAtLeast"]
    rule.targeting = ".self"
    for name in NAMES:
        # The duplicate itself is an effect, so the spell ends with the last of them.
        eff = Eff(rule.duration.need("duplicates"))
        eff.keep = True
        rule.effects.append((eff, name))
    rule.body += [f"{{ op := .applyEffect §{k}§ .target }}" for k in range(3)]
    for left in (3, 2, 1):
        # A die for each that is left, until one of them shows enough. The last one goes first.
        k = left - 1
        body = []
        for i in range(left):
            body += [f"{{ op := .roll {sides}" + (f", guard := .rolled 1 {least - 1}" if i else "") + " }",
                     f"{{ op := .deed .divert, guard := .rolled {least} {sides} }}",
                     f"{{ op := .endEffect (.kind §{k}§.id) .target, guard := .rolled {least} {sides} }}"]
        needs = [f".hasEffect §{k}§.id"] + [f".lacksEffect §{j}§.id" for j in range(left, 3)]
        rule.derived.append((f"spared{left}", "ReactionSpec", {
            "magic": rule.after_magic, "trigger": ".attackHit", "role": ".target", "requires": lst(needs), "sourceRequires": "[.hasNot .blinded]",
            "occasions": "[[.untold .exempt]]", "aim": ".self", "forced": "true", "body": lst(body)}))
