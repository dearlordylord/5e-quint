"""Features that add an ability modifier to the damage of some spells, and weapons that are better for a while."""
from core import Missing, maps


def passive(out, modifier):
    base = out.record.base + getattr(out.record, "offset", 0)
    out.passives.append(f"{{ feature := ⟨{base}⟩, modifiers := [{modifier}] }}")
    out.grants.append((f"srd-{out.record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("feature", "class_cantrip_damage_ability_modifier")
def cantrips(node, out):
    """Potent Spellcasting. A sheet has one class that casts, so its cantrips are those of the class."""
    node["cantripSourceClassName"]
    more = node["improvement"]
    if more.kind == "cantrip_damage_temporary_hit_points":
        out.record.cut("Temporary Hit Points for somebody after the damage of a cantrip")
    elif more.kind == "cantrip_range_increase":
        out.record.ignored["improvement:cantrip_range_increase"] = "range is a caller fact (`out-of-range`)"
    else:
        raise Missing(f"improvement:{more.kind}")
    out.record.close(more)
    passive(out, f"{{ of := [.cantrip], damage := .ability .{node['ability']} }}")


@maps("feature", "spell_damage_roll_ability_modifier")
def one_roll(node, out):
    """"You can add your modifier to one damage roll of that spell." Who has it always does. A casting of the model has
    one damage roll: whatever comes on later turns is not part of the casting."""
    if node["damageRollCount"] != 1:
        raise Missing("value:damageRollCount")
    which = node["spellFilter"]
    if which.kind == "deals_damage_type":
        of, deals = "[.cast]", f", deals := some .{which['damageType']}"
    elif which.kind == "class_spell_school":
        which["spellSourceClassName"]
        of, deals = f"[.cast, .school .{which['school']}]", ""
    else:
        raise Missing(f"filter:{which.kind}")
    out.record.cut("leaving the bonus out")
    passive(out, f"{{ of := {of}, damage := .ability .{node['ability']}{deals} }}")
