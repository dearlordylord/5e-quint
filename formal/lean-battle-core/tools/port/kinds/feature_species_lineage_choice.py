"""Elven, Gnomish and Fiendish lineages: each option is a word of its own for the sheet. What it brings at a character
level is there if the sheet has the level. The spells are cast without a slot, each with a pool of its own."""
from core import Missing, maps
from kinds.sheet_changes import SheetPlace
from rule import CASTERS


@maps("feature", "species_lineage_choice")
def species_lineage_choice(node, out):
    record = node.record
    node["choiceKey"], node.want("timing", "species_selection")
    if node["spellcastingAbilityChoice"].kind != "spellcasting_ability_choice":
        raise Missing("value:spellcastingAbilityChoice")
    if node["spellcastingAbilityChoice"]["abilities"] != CASTERS:
        raise Missing("value:spellcastingAbilityChoice.abilities")
    every = []
    for i, option in enumerate(node["options"]):
        option["displayName"]
        word = f"{record.word}/{option['id']}"
        if "cantripReplacement" in option:
            option["cantripReplacement"].want("trigger", "long_rest")
            record.ignored["cantripReplacement"] = "it needs a rest"
            record.close(option["cantripReplacement"])
            option["cantripReplacement"].kind
        place = SheetPlace(record, out, word, 40 + i)
        mechanics = record.family(option["mechanics"])
        if mechanics.kind != "passive":
            raise Missing(f"feature:{mechanics.kind}(lineage)")
        for grant in mechanics["grants"]:
            record.map("effect", grant, place)
        always = take(record)
        later = []
        for level in option.get("characterLevelGrants", []):
            level["characterLevel"]
            for grant in level["grants"]:
                record.map("effect", grant, place)
            later += [(level["characterLevel"], r) for r in take(record, len(every) + len(always) + len(later))]
        if record.missing:
            continue
        record.untranslated = False
        before = len(out.grants)
        place.finish()
        base = f"(({out.grants.pop()[1]}) : Creature → Creature) c" if len(out.grants) > before else "c"
        for k, a in enumerate(CASTERS):
            steps = f"let c := (({base}).learn ⟨{record.base + 3}⟩).learn ⟨{record.base + k}⟩; "
            for level, r in later:
                steps += f"let c := if {level} ≤ c.level then c.learn ⟨{record.base + 3}⟩ (some ({r.charges[0]}, {r.pool})) else c; "
            out.grants.append((f"srd-{word}.{a}", f"fun c => {steps}c"))
        every += always + [r for _, r in later]
    if not record.missing:
        for r in every:
            out.add(r)


def take(record, before=0):
    """The spells that were just read, with blocks of ids behind those of the options before."""
    rules, record.casts = record.casts, []
    for k, r in enumerate(rules):
        r.block = 100 * (before + k)
        if r.pool:
            r.charges = (f"⟨{record.base + 4 + before + k}⟩", 1, 0)
    return rules
