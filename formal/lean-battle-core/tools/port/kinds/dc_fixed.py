"""A DC as printed."""
from core import maps


@maps("dc", "fixed")
def fixed(node, rule):
    return f"(.flat {node['dc']})"
