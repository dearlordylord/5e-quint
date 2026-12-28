"""How a creature has moved before a hit is a caller fact: `charged-<monster>`, said about the target."""


def charged(monster, node):
    """`node`: where the record says how far. The caller knows that as well."""
    node["minimumMovementFeet"]
    word = f"charged-{monster.record.word}"
    known = dict(monster.out.words)
    if word not in known:
        known[word] = f".inside ⟨{monster.ident(90 + len(known))}⟩"
        monster.out.words.append((word, known[word]))
    monster.record.ignored.setdefault("minimumMovementFeet", "how it moved is a caller fact (`charged-…`)")
    return f"({known[word]})"
