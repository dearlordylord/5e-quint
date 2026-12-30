from core import maps


@maps("effect", "composite")
def composite(node, place):
    for effect in node["effects"]:
        node.record.map("effect", effect, place)
