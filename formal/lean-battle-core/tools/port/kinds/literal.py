from core import maps


@maps("literal", "literal")
def literal(node):
    return node["value"]
