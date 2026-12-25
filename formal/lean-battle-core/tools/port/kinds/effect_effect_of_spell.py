"""A potion with "the effect of the Bless spell (no Concentration required)": what the spell does to its target, for as long as the potion says.
There is no save and no slot."""
from core import Missing, Node, maps


def effects_of(spell, mode):
    """The effect nodes of a spell that does one thing to its targets, or those of one of its modes."""
    m = spell["mechanics"]
    if m["family"] == "ongoing_effect" and "initialPhase" not in m and all(o["trigger"] == {"kind": "passive"} for o in m["operations"]):
        found = [o["effect"] for o in m["operations"]]
    elif m["family"] == "activation" and len(m.get("phases", [])) == 1:
        phase = m["phases"][0]
        found = phase["effects"] if phase["kind"] == "direct" else [phase["onFail"]] if phase["kind"] == "save_gate" else None
    else:
        found = None
    if found and mode:
        options = [o["effects"] for e in found if e["kind"] == "choose_effect_mode" for o in e["options"] if o["id"] == mode]
        found = options[0] if len(found) == 1 and len(options) == 1 else None
    if not found:
        raise Missing(f"effect:effect_of_spell({spell['id']})")
    return found


@maps("effect", "effect_of_spell")
def effect_of_spell(node, place):
    record, spell = node.record, node["spellId"]
    if place.rule.concentration:
        raise Missing("effect:effect_of_spell(with Concentration)")
    effects = effects_of(record.library[spell], node.get("modeId"))
    if "aftermath" in node:
        node.want("aftermath", "none")
        effects = [e for e in effects if e["kind"] != "effect_end_target_state"]
    # What the mapper of the spell itself does not read would be lost here, so each effect is audited as if it stood in the record.
    for e in effects:
        record.map("effect", Node(e, f".effect_of_spell<{spell}>", record), place)
        record.audit(e, f".effect_of_spell<{spell}>")
