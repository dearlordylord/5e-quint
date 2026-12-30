from core import maps


@maps("effect", "break_concentration")
def break_concentration(node, place):
    place.op(".endConcentration .target")
