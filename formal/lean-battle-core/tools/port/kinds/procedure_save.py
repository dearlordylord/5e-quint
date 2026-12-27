"""A breath or the like: everybody in an area makes a save against one roll of damage, with a printed DC."""
from core import Missing, maps
from kinds.damage_type import damage_type
from kinds.limits import limits
from kinds.procedure_attack_roll import printed_dice
from lean import int_, struct, where


@maps("procedure", "save")
def save(node, monster, entry, place):
    record, out = node.record, monster.out
    refs = entry["resourceRefs"]
    marks, resource = limits(refs, monster)
    if node["area"].kind not in ("cone", "line", "cube", "sphere", "emanation"):
        raise Missing(f"area:{node['area'].kind}")
    record.ignored.setdefault("procedure:save.area", "the caller names the creatures in an area")
    record.close(node["area"])
    fail = node["onFail"]
    if fail.kind != "damage":
        raise Missing(f"procedure:save(onFail {fail.kind})")
    if node["onSuccess"].kind not in ("half_damage", "none"):
        raise Missing(f"procedure:save(onSuccess {node['onSuccess'].kind})")
    half = "" if node["onSuccess"].kind == "half_damage" else " (half := false)"
    dice, sides, flat = printed_dice(fail)
    packet = struct({"dice": f".dice (.flat {dice}) {sides}", "bonus": f".flat {int_(flat)}" if flat else None,
                     "type": f".fixed {damage_type(fail['damageType'], None)}"})
    if node["dc"].kind != "fixed":
        raise Missing(f"dc:{node['dc'].kind}")
    k = monster.specials
    monster.specials += 1
    ident = monster.ident(10 + k)
    budget = {"actions": "actions", "bonusActions": "bonusActions"}.get(place)
    if budget is None:
        raise Missing(f"procedure:save({place})")
    out.defs.append(f"/-- {node['name']}. -/\n" + where(f"special{k} : ActionSpec", {
        "id": f"⟨{ident}⟩", "magic": ".mundane", "requires": f"[.hasFeature ⟨{monster.ident(0)}⟩]",
        "cost": struct({"budget": f"{{ {budget} := 1 }}", "resource": resource, "marks": marks}), "targeting": ".creatures everybody",
        "shared": f"[{packet}]", "body": f"[{{ op := .saveDamage .{node['ability']} (.flat {node['dc']['dc']}){half} }}]"}))
    out.actions.append(f"special{k}")
    out.verbs.append((f"srd-{record.word}.{monster.word(node['name'])}", "action", ident))
