"""SRD "Magic Initiate": "Choose a level 1 spell from the same list. You always have that spell prepared. You can cast it once without a spell slot, and you
regain the ability to cast it in that way when you finish a Long Rest." The cantrips, and the spell with a slot, are records of their own."""
from core import maps
from kinds.effect_grant_spell_access import cast
from rule import CASTERS


@maps("feature", "magic_initiate")
def magic_initiate(node, out):
    record = node.record
    of = next(x for x in record.library.values() if x["kind"] == "class" and x["className"] == node["spellList"])
    listed = of["spellcasting"]["preparedAccess"]
    spells = listed["spellIds"] if "spellIds" in listed else [s["spellId"] for s in listed["spells"]]
    record.ignored["magic_initiate:cantrips"] = "what it grants is a record of its own"
    for s in sorted(spells):
        if record.library.get(s, {}).get("mechanics", {}).get("level") == 1:
            cast(record, s, None, None, pool="1")
    for r in record.casts:
        # Whoever has chosen one spell has uses for that one only.
        for i, a in enumerate(CASTERS):
            word = f"srd-{record.word}/{r.effect_name}.{a}"
            out.grants.append((word, f"fun c => ((c.learn ⟨{record.base + 3}⟩ none).learn ⟨{record.base + i}⟩).learn ⟨{record.base + 3}⟩ (some ({r.charges[0]}, 1))"))
        out.add(r)
    record.casts = []
