"""Spirits that appear in a place and move with the caster. Where they are and who is near them is said by the caller."""
from core import maps


@maps("attachment", "spell_spatial_manifestation")
def manifestation(node, rule):
    m = node["manifestation"]
    [m[k] for k in m.raw if k not in ("formChoice",)]
    if "formChoice" in m:
        [m["formChoice"][k] for k in m["formChoice"].raw]
    [node["placement"][k] for k in node["placement"].raw]
    node.record.ignored["attachment:spell_spatial_manifestation"] = "places and looks are not part of the model"
    return None
