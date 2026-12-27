"""A place or an object. It can only hold effects that the model does not see: nobody is a target."""
from core import maps


@maps("attachment", "location", "object")
def location(node, rule):
    node.record.close(node)
    return None
