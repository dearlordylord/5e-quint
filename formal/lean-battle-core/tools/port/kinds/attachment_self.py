from core import maps


@maps("attachment", "self")
def self_(node, rule):
    return ".self"
