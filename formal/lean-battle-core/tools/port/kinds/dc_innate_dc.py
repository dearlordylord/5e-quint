"""The DC of something that is no spell: 8, an ability modifier and the Proficiency Bonus."""
from core import Missing, maps


@maps("dc", "innate_dc")
def innate_dc(node, rule):
    if node["base"] != 8:
        raise Missing("dc:innate_dc")
    return f"(.ability .{node['ability']})"
