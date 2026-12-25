"""Giant Ancestry of a Goliath. The record names the boons, and each of them is a word of the content language like any other. What they do
is in SRD character-origins.md, "Giant Ancestry"."""
from core import Missing, maps
from kinds.answers import answer
from kinds.uses_use_count import number
from lean import where


@maps("feature", "species_ancestry_benefit_choice")
def giant_ancestry(node, out):
    record, base = node.record, node.record.base
    node["choiceKey"], node.want("timing", "species_selection")
    if node["resource"].kind != "use_count" or node["resetCadence"].kind != "long_rest":
        raise Missing(f"uses:{node['resource'].kind}")
    record.ignored["resetCadence"] = "rests and dawns are outside of a battle"
    pool = f"(some (⟨{base}⟩, {number(node['resource']['cap'])}))"
    for i, option in enumerate(node["options"]):
        option["displayName"]
        boon = BOONS.get(option["id"])
        if boon is None:
            raise Missing(f"boon:{option['id']}")
        word = option["id"].replace("_", "-")
        boon(out, i, [f".hasFeature ⟨{base + i}⟩"], word)
        out.grants.append((f"srd-{record.word}/{word}", f"fun c => c.learn ⟨{base + i}⟩ {pool}"))


def use(out, price=""):
    return f"{{ {price}resource := some (⟨{out.record.base}⟩, 1) }}"


def after_hit(out, i, own, word, body, **more):
    """"When you hit a target with an attack roll and deal damage to it, you can also …\""""
    answer(out, i, name(word), ".struck", ".source", body, use(out), own, "[[.didDamage]]", aim=".target", **more)


def name(word):
    first, *rest = word.split("-")
    return first + "".join(w.capitalize() for w in rest)


def cloud(out, i, own, word):
    """"As a Bonus Action, you magically teleport up to 30 feet to an unoccupied space you can see." Where it is only the caller knows."""
    out.defs.append(where(f"{name(word)} : ActionSpec", {"id": f"⟨{out.record.base + i}⟩", "magic": ".effect", "requires": f"[{own[0]}]",
                                                       "cost": use(out, "budget := { bonusActions := 1 }, "), "targeting": ".self", "body": "[]"}))
    out.actions.append(name(word))
    out.verbs.append((f"srd-{out.record.word}/{word}", "action", out.record.base + i))


def fire(out, i, own, word):
    after_hit(out, i, own, word, ["{ op := .damage [{ dice := .dice (.flat 1) 10, type := .fixed .fire }] }"])


def frost(out, i, own, word):
    base = out.record.base
    out.defs.append(where("chilled : EffectKind", {"id": f"⟨{base}⟩", "expiry": ".startOfSource 1", "speed": "{ plus := -2 }", "perSource": "true"}))
    out.effects.append("chilled")
    out.effect_names[str(base)] = [out.record.word]
    after_hit(out, i, own, word, ["{ op := .damage [{ dice := .dice (.flat 1) 6, type := .fixed .cold }] }", "{ op := .applyEffect chilled .target }"])


def hill(out, i, own, word):
    after_hit(out, i, own, word, ["{ op := .applyEffect prone .target }"], targetRequires="[.sizeUpTo .large]")


def stone(out, i, own, word):
    answer(out, i, name(word), ".wouldTake", ".target", ["{ op := .adjust .soften (.dice (.flat 1) 12) [.ability .con] }"],
           use(out, "budget := { reactions := 1 }, "), own)


def storm(out, i, own, word):
    """The distance is a caller fact."""
    answer(out, i, name(word), ".damaged", ".target", ["{ op := .damage [{ dice := .dice (.flat 1) 8, type := .fixed .thunder }] }"],
           use(out, "budget := { reactions := 1 }, "), own, "[[.another]]", aim=".source")


BOONS = {"clouds_jaunt": cloud, "fires_burn": fire, "frosts_chill": frost, "hills_tumble": hill, "stones_endurance": stone, "storms_thunder": storm}
