"""Lean text. Terms are plain strings."""


def lst(items):
    return "[" + ", ".join(items) + "]"


def struct(fields, base=None):
    """`{ a := 1, b := 2 }` without the fields that are `None`."""
    inner = ", ".join(f"{k} := {v}" for k, v in fields.items() if v is not None)
    return "{ " + (f"{base} with " if base else "") + inner + " }"


def where(head, fields):
    """`def head where` with one field on each line."""
    lines = [f"def {head} where"]
    for k, v in fields.items():
        if v is None:
            continue
        line = f"  {k} := {v}"
        lines.append(line)
    return "\n".join(lines)


def int_(n):
    return str(n) if n >= 0 else f"({n})"


def string(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def camel(snake):
    return "".join(p[:1].upper() + p[1:] for p in snake.split("_"))


def comment(text):
    # `check.sh` looks for escape hatches by word, also in comments.
    return "/-- " + text.replace("-/", "- /") + " -/"


PER_ABILITY = ["str", "dex", "con", "int", "wis", "cha"]


def per_ability(default, some):
    """`{ PerAbility.all d with dex := x }`, or `.all x` if all six agree."""
    if len(some) == 6 and len(set(some.values())) == 1:
        return f".all {next(iter(some.values()))}"
    return "{ PerAbility.all " + default + " with " + ", ".join(f"{a} := {some[a]}" for a in PER_ABILITY if a in some) + " }"
