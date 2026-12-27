"""Multiattack: for each attack of it, the attacks of the stat block that it may be."""
from core import maps
from lean import lst


@maps("procedure", "multiattack")
def multiattack(node, monster, entry, place):
    record = node.record
    node["name"]
    owed = []
    for d in node["dispatches"]:
        ordinals = d.get("procedureOrdinals") or [d["procedureOrdinal"]]
        n = record.number(d["count"])
        if any(o not in monster.ordinals for o in ordinals):
            record.cut("Multiattack: a part of it is no attack that is in the model")
            record.close(node)
            return
        owed += [lst([str(monster.ordinals[o]) for o in ordinals])] * n
    monster.multiattack = lst(owed)
