"""Shield against Magic Missile, and a Brooch of Shielding. The spell itself asks who is safe from it, see `safe`."""
from core import Missing, maps
from kinds.trigger_any_of import named


def places(value, kind, spell):
    if isinstance(value, dict):
        return (value.get("kind") == kind and value.get("spellId") == spell) or any(places(v, kind, spell) for v in value.values())
    return isinstance(value, list) and any(places(v, kind, spell) for v in value)


@maps("effect", "negate_named_effect")
def negate_named_effect(node, place):
    node["spellId"]
    node.want("scope", "damage_only")
    if getattr(place, "passive", False):
        if node.record.kind != "magic_item":
            raise Missing("effect:negate_named_effect")
        place.learns = True
    elif node.record.kind != "spell":
        raise Missing("effect:negate_named_effect")


def safe(record, rule):
    """The spell of `record` does no damage to whoever is safe from it by name, and tells its targets if somebody has an answer."""
    likes = []
    for other, raw in sorted(record.library.items()):
        if places(raw, "targeted_by_named_spell", record.id):
            rule.limits["announces"] = f"some {named(record, record.id)}"
        if places(raw, "negate_named_effect", record.id):
            likes.append((".knows" if raw["kind"] == "magic_item" else ".under") + f" ⟨{record.ids[other][0]}⟩")
    if not likes:
        return
    guard = ".if_ [" + ", ".join(f".notTarget ({x})" for x in likes) + "]"
    for i, instr in enumerate(rule.body):
        if not instr.startswith("{ op := .damage "):
            continue
        if "guard :=" in instr:
            raise Missing("effect:negate_named_effect", "damage that depends on something already")
        rule.body[i] = instr[:-2] + f", guard := {guard} }}"
