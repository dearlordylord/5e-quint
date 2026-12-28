"""A time span that starts when the spell is cast. A round is six seconds: a minute ends at the start of
the caster's tenth turn from now."""
from core import Missing, load, maps
from rule import Duration

ROUNDS = {"minute": 10, "hour": 600, "day": 14400}
ONE_ROUND = load("one_round.json")


def turns(value, record):
    if "upcastTiers" in value and value["unit"] in ("hour", "day") and all(t["amount"] > value["amount"] for t in value["upcastTiers"]):
        [t["atSlot"] for t in value["upcastTiers"]]
        record.ignored["duration.upcastTiers"] = "hours are longer than any battle"
    if value["unit"] == "round":
        # The record does not say which boundary of which turn ends "1 round". The SRD text does.
        known = ONE_ROUND.get(record.id)
        if known is None or value["amount"] != 1:
            raise Missing("duration:round", "the record does not say at which turn boundary the round ends")
        return known["expiry"]
    if value["unit"] not in ROUNDS:
        raise Missing(f"duration:{value['unit']}")
    return f".startOfSource {value['amount'] * ROUNDS[value['unit']]}"


def early(node, record):
    out = []
    for e in node.get("earlyEnd", []):
        moments = record.map("early", e)
        out += moments or []
    return out


@maps("duration", "timed")
def timed(node, rule):
    return Duration(turns(node["value"], node.record), ends_on=early(node, node.record))
