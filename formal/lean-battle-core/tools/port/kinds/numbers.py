"""A bonus or penalty: a number, or dice. `2d1` is how the content writes the number 2."""
from core import Missing


def signed(delta):
    """(number, None) or (None, `Span` term)."""
    sign = delta["sign"]
    if sign not in ("+", "-"):
        raise Missing(f"value:sign {sign}")
    if delta.kind == "fixed_number":
        return (delta["amount"] if sign == "+" else -delta["amount"]), None
    if delta.kind == "fixed_dice":
        dice, sides = delta["dice"], delta["dieSize"]
        if sides == 1:
            return (dice if sign == "+" else -dice), None
        return None, f".{'plus' if sign == '+' else 'minus'} {dice} {sides}"
    raise Missing(f"delta:{delta.kind}")
