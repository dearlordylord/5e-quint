from core import maps
from rule import Duration


@maps("duration", "instantaneous")
def instantaneous(node, rule):
    return Duration(why="instantaneous")
