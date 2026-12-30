"""A species: size, creature type and Speed of a sheet. Its traits are records of their own."""
from core import Missing, maps


@maps("record", "species")
def species(node, out):
    record = node.record
    node["species"], node["traits"]
    record.close(node["traits"])
    record.ignored["species.traits"] = "each trait is a record of its own"
    if "draconicAncestry" in node:
        record.close(node["draconicAncestry"])
        record.ignored["species.draconicAncestry"] = "the traits that use it are records of their own"
    size = node["size"]
    sizes = [size["size"]] if size.kind == "fixed" else size["options"] if size.kind == "choice" else None
    if sizes is None:
        raise Missing(f"size:{size.kind}")
    speed = node["speed"]["walkFeet"]
    for i, z in enumerate(sizes):
        out.grants.append((f"srd-{record.word}" + (f"/{z}" if i else ""),
                           f"fun c => {{ c with type := .{node['creatureType']}, size := .{z}, speed := {speed // 5},"
                           f" budget := .fresh {speed // 5} }}"))
