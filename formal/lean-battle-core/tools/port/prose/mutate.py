#!/usr/bin/env python3
"""Changes one pattern of the grammar at a time and says who notices: the golden forms, a cross-check inside the parser, the comparison with the
entries that a person has written as structure, or the 40 entries by hand.   tools/port/prose/mutate.py <empty folder>"""
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = os.path.dirname(HERE)
sys.path.insert(0, PORT)

from content import REPO  # noqa: E402

# name, what it breaks, file, old text, new text
MUTANTS = [
    ("dice-flat", "the fixed part of the dice loses its sign and value", "grammar.py", "int(m[5] or 0) * (-1 if m[4] == \"-\" else 1)", "0"),
    ("die-size", "a die with two more sides", "grammar.py", "dice, sides, flat = int(m[2]), int(m[3]),", "dice, sides, flat = int(m[2]), int(m[3]) + 2,"),
    ("whose-turn", "`its next turn` is the turn of the attacker", "grammar.py", 'if m[2] in ("its", "the target\'s") else "source"', 'if m[2] == "the target\'s" else "source"'),
    ("start-or-end", "every condition ends at the end of a turn", "grammar.py", "turn_{m[1]}\"}", "turn_end\"}"),
    ("one-condition", "only the first of two conditions is read", "grammar.py", "return [w.lower() for w in re.findall(COND, text)]", "return [w.lower() for w in re.findall(COND, text)][:1]"),
    ("limbs", "`from one of two claws` is consumed and forgotten", "grammar.py", "heldBy=held)", "heldBy=None)"),
    ("first-clause-only", "`If the target is Large or smaller` is about the first clause only", "grammar.py", "immediately before the hit)?, (?P<rest>.+)\")", "immediately before the hit)?, (?P<rest>[^,]+)\")"),
    ("any-size", "the size is always Large", "grammar.py", '"maxCreatureSize": m["size"].lower(), "effects"', '"maxCreatureSize": "large", "effects"'),
    ("twice", "`uses X twice` is once", "grammar.py", 'return [node] * (2 if m["twice"] else 1)', "return [node]"),
    ("replace-count", "`can replace two attacks` is one", "grammar.py", '"any" if m["any"] else COUNT[m["n"] or "one"]', '"any" if m["any"] else 1'),
    ("not-again", "`can't take this action again` is consumed and forgotten", "grammar.py", "entry.round_limit = True", "pass"),
    ("half", "a successful save takes no damage", "grammar.py", 'return [{"kind": "half_damage", **', 'return [{"kind": "none", **'),
    ("minute", "`After 1 minute` is consumed and forgotten", "grammar.py", '    node["repeatSave"]["succeedsAfterMinutes"] = 1\n', ""),
    ("undead", "`isn't an Undead` is consumed and forgotten", "entry.py", '{"exceptTypes": ["undead"]}),', "{}),"),
    ("loose-self", "anybody may stand where the creature itself is meant", "grammar.py", 'dict(own)[m[1]] if m[1] in dict(own)', '(r"[\\w\' -]+" if m[1] == "self" else dict(own)[m[1]]) if m[1] in dict(own)'),
    ("recharge", "`Recharge 5\u20136` is Recharge 6", "entry.py", 'want.append({"kind": "recharge", "minimumRoll": int(m[1])})', 'want.append({"kind": "recharge", "minimumRoll": 6})'),
    ("flat-unchecked", "the damage is not compared with the modifier", "entry.py", "if flat is None or self.mod(a) == flat]", "]"),
    ("save-ability", "Wisdom saves are Charisma saves", "grammar.py", '"Wisdom": "wis"', '"Wisdom": "cha"'),
]


def main(argv):
    copy = os.path.join(argv[0], "port")
    shutil.copytree(PORT, copy, ignore=shutil.ignore_patterns("__pycache__"))
    env = {**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "DND_REPO": REPO}

    def run(script):
        p = subprocess.run([sys.executable, os.path.join(copy, "prose", script)], capture_output=True, text=True, env=env)
        return p.stdout + (f"crash: {p.stderr.strip().splitlines()[-1]}" if "Traceback" in p.stderr else "")

    same = lambda out: sum(int(n) for n in re.findall(r"the same +(\d+)", out))
    refused = lambda out: sum(int(n) for n in re.findall(r"mismatch +(\d+)", out))
    before, rows = run("compare.py"), []
    for name, about, file, old, new in MUTANTS:
        path = os.path.join(copy, "prose", file)
        text = open(path, encoding="utf8").read()
        if text.count(old) != 1:
            raise SystemExit(f"{name}: the text to replace occurs {text.count(old)} times in {file}")
        open(path, "w", encoding="utf8").write(text.replace(old, new))
        golden, typed = run("golden.py"), run("compare.py")
        m = re.search(r"(\d+) different", golden)
        nets = []
        if m and int(m[1]):
            nets.append(f"golden: {m[1]}")
        elif not m:
            nets.append(golden.strip()[-120:])
        if same(typed) < same(before):
            nets.append(f"authored entries: {same(before) - same(typed)}")
        if refused(typed) > refused(before):
            nets.append(f"cross-check: {refused(typed) - refused(before)}")
        loose = run("perturb.py") if not nets else ""
        found = sum(int(n) for n in re.findall(r"(\d+) without", loose))
        if loose and found > BASE:
            nets.append(f"perturb: {found - BASE} more changes slip through")
        rows.append((name, about, "; ".join(nets) or "NOT CAUGHT"))
        print(*rows[-1], sep="\t", flush=True)
        open(path, "w", encoding="utf8").write(text)
    with open(os.path.join(HERE, "mutants.tsv"), "w", encoding="utf8") as f:
        f.write("mutant\twhat is broken\tcaught by\n" + "\n".join("\t".join(r) for r in rows) + "\n")
    return 1 if any(r[2] == "NOT CAUGHT" for r in rows) else 0




if __name__ == "__main__":
    BASE = sum(int(l.split("\t")[1]) for l in open(os.path.join(HERE, "perturb.tsv"), encoding="utf8").read().splitlines()[1:])
    sys.exit(main(sys.argv[1:]))
