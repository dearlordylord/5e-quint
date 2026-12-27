"""A consequence that a creature has by being what it is."""
import re

from lean import lst, where


def forced(monster, name, fields, whoever=False):
    """A consequence of having the trait. `whoever`: it happens to others, so nobody has to have the feature."""
    ident = monster.ident(60 + monster.traits)
    monster.traits += 1
    word = "trait" + re.sub(r"[^A-Za-z]", "", name)
    own = [] if whoever else [f".hasFeature ⟨{monster.ident(0)}⟩"]
    monster.out.defs.append(f"/-- {name} -/\n" + where(f"{word} : ReactionSpec", {
        "id": f"⟨{ident}⟩", "magic": ".mundane", "requires": lst(own + fields.pop("requires", [])),
        "forced": fields.pop("forced", "true"), **{k: v for k, v in fields.items() if k in ("trigger", "role")},
        **{k: v for k, v in fields.items() if k not in ("trigger", "role", "body")}, "body": lst(fields["body"])}))
    monster.out.reactions.append(word)
