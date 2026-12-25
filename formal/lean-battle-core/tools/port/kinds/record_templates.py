"""+1, +2 and +3 weapons, armor and shields: a word for each variant."""
from core import Missing, maps
from kinds.feature_passive import read


@maps("record", "weapon_template", "armor_template", "shield_template")
def template(node, out):
    record = node.record
    for key in ("template", "armorApplicability", "weaponApplicability"):
        if key in node.raw:
            record.close(node[key])
    record.ignored["template.applicability"] = "the sheet says which item it is"
    if "ammunitionQuantity" in node:
        raise Missing("record:weapon_template(ammunition)", "a bonus for some pieces of ammunition")
    shield = 0
    if "armorClassProjection" in node:
        p = node["armorClassProjection"]
        if p.kind != "trained_shield_bonus":
            raise Missing(f"formula:{p.kind}")
        p.want("handUse", "shield"), p.want("trainingRequired", "shield")
        shield = p["bonus"]
    for i, v in enumerate(node["variants"]):
        magic = v["magic"]
        v["name"]
        for key in ("attunement", "destruction", "rarity"):
            record.close(magic[key])
        record.ignored["variant.attunement, destruction, rarity"] = "the sheet says who has it"
        m = record.family(magic["mechanics"])
        if m.kind != "passive":
            raise Missing(f"record:template({m.kind})")
        read(m, out, v["id"].removeprefix("magic_item_").replace("_", "-"), i, shield)
