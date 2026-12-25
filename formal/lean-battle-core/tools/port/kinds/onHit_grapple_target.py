"""A grapple on a hit, as data. The same effect as for one that is read from prose (`prose/shapes.py`)."""
from core import Node, maps
from kinds.damage_type import damage_type
from kinds.holding import choke, share
from lean import lst
from prose.shapes import Setting


@maps("onHit", "grapple_target")
def grapple_target(node, riders, after, monster):
    """SRD "Grappling": "it can grapple only one creature at a time with that part, and the grappler can't use that part to target another
    creature unless it ends the grapple." The caller ends it with `release`, and says `torn-away` if something has moved them apart."""
    record = node.record
    n = node["creatureLimit"]
    if "preventsTeleportation" in node:
        node.want("preventsTeleportation", True)
        why = "places are not part of the model: the caller sees to it that nobody teleports"
        record.ignored.setdefault("onHit:grapple_target.preventsTeleportation", why)
    more = [node["conditionWhileGrappled"]] if "conditionWhileGrappled" in node else []
    held = {"kind": "conditions", "conditions": ["grappled", *more], "escapeDc": node["escapeDc"]}
    if "escapeCheckRollMode" in node:
        held["escapeMode"] = node.want("escapeCheckRollMode", "disadvantage")
    if "smothering" in node:
        return smother(node, node["smothering"], held, after, monster, n)
    at = Setting(monster, "actions")
    after.append((at.does(Node(held, "", record)), node.get("maxCreatureSize")))
    monster.grips.append(f"{{ by_ := {at.first}.id, most := some {n} }}")
    if "barredProcedureOrdinal" in node:
        ordinal = node["barredProcedureOrdinal"]
        monster.later.append(lambda: monster.also(ordinal, "grips", f"{{ by_ := {at.first}.id, own := false }}"))


def smother(node, how, held, after, monster, n):
    """"If the target is a Medium or smaller creature, the rug can give it the Grappled condition instead of dealing damage." Who wants
    that says so with an attack of its own."""
    record, out = node.record, monster.out
    how.want("replacesHitDamage", "attacker_may_choose"), how.want("sourceAttacks", "cannot_repeat_this_attack")
    how.want("suffocating", True), how.want("halvesDamageAndTargetTakesTheSame", True)
    hurt = how["turnStartDamage"]
    at = Setting(monster, "actions")
    raw = {**held, "conditions": held["conditions"] + [how["condition"]], "whileItLasts": [{"kind": "damage", "at": "target_turn_start", **hurt.raw}]}
    hurt["amount"], hurt["damageType"]
    body = at.does(Node(raw, "", record))
    monster.grips.append(f"{{ by_ := {at.first}.id, most := some {n}, own := false }}")
    fresh, level = choke(monster, at.first)
    size = node["maxCreatureSize"]
    body = [b.split(", guard")[0].removesuffix(" }") + " }" for b in body]
    guarded = [b.removesuffix(" }") + f", guard := .hitUpTo .{size} }}" for b in fresh + body]
    ident = monster.ident(58)
    out.actions.append(f"{{ id := ⟨{ident}⟩, magic := .mundane, requires := [.hasFeature ⟨{monster.ident(0)}⟩], cost := {{ budget := {{ actions := 1 }} }}, "
                       f"targeting := .creatures 1 (others := true), targetRequires := [.unlike (.immune .grappled)], attack := some {monster.number}, body := [{{ op := .attackRoll .weapon }}, {', '.join(guarded)}, {{ op := .aftermath, guard := .hit }}] }}")
    out.verbs.append((f"srd-{record.word}.wrap", "action", ident))
    share(monster, at.first)
    record.cut("Smother: choosing the grapple only after the hit, or with an Opportunity Attack")
