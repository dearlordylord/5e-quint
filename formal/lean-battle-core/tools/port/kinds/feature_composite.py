"""Several parts, each with a family of its own."""
from core import maps


@maps("feature", "composite")
def composite(node, out):
    for part in node["parts"]:
        node.record.map("feature", node.record.family(part), out)
    if sum(1 for w, _ in out.grants if w == f"srd-{node.record.word}") > 1:
        # One word gives all of it.
        word = f"srd-{node.record.word}"
        terms = [t for w, t in out.grants if w == word]
        out.grants = [(w, t) for w, t in out.grants if w != word]
        out.grants.append((word, " ∘ ".join(f"(({t}) : Creature → Creature)" for t in reversed(terms))))
