"""An attack of a stat block. It becomes a `Weapon` with its printed bonus. What else happens on a hit is a
consequence of every attack with it (`Basic.onHit`), and a price of its own makes it an action of its own."""
from core import Missing, maps
from kinds.attack_advantage_when import advantage_when
from kinds.charge import charged
from kinds.damage_type import damage_type
from kinds.limits import limits
from lean import int_, lst, struct


@maps("procedure", "attack_roll")
def attack_roll(node, monster, entry, place):
    record, out = node.record, monster.out
    if place != "actions":
        raise Missing(f"procedure:attack_roll({place})")
    marks, uses = limits(entry["resourceRefs"], monster)
    ranged = node.want("attackType", "melee", "ranged", "melee_or_ranged") == "ranged"
    number = len(monster.attacks)
    name = node["name"]
    weapon, riders, after = None, [], []
    monster.hits, monster.drains, monster.grips = node["onHit"], False, []
    monster.number = number
    for hit in monster.hits:
        if hit.kind == "damage":
            dice, sides, flat = printed_dice(hit)
            type_ = damage_type(hit["damageType"], None)
            if "resistanceNotGrantedBy" in hit:
                hit.want("resistanceNotGrantedBy", "being_underwater")
                record.ignored.setdefault("onHit:damage.resistanceNotGrantedBy", "being underwater gives nothing in the model")
            if weapon is None:
                weapon = {"diceCount": dice, "diceSides": sides, "ability": f".{node['attackAbility']}",
                          "damageType": type_, "toHit": f"some {int_(record.number(node['attackBonus']))}",
                          "flat": f"some {int_(flat)}"}
            else:
                riders.append(rider(dice, sides, flat, type_))
        elif hit.kind == "damage_with_alternative" and weapon is None:
            # All of its damage is a rider: it depends on a circumstance. The weapon itself has no dice.
            weapon = {"diceCount": 0, "diceSides": 1, "ability": f".{node['attackAbility']}", "damageType": damage_type(hit["damageType"], None),
                      "toHit": f"some {int_(record.number(node['attackBonus']))}", "flat": "some 0"}
            alternatives(hit, riders, monster)
        else:
            record.map("onHit", hit, riders, after, monster)
    if weapon is None:
        raise Missing("procedure:attack_roll(no damage)")
    if isinstance(node.raw.get("advantageWhen"), str):
        advantage_when(node, monster)
    if monster.drains:
        # The packet that drains is a rider, so every attack with it drains. The weapon itself has no dice.
        riders.insert(0, rider(weapon["diceCount"], weapon["diceSides"], int(weapon["flat"].removeprefix("some ").strip("()")), weapon["damageType"], drains=True))
        weapon.update({"diceCount": 0, "diceSides": 1, "flat": "some 0"})
    if ranged:
        weapon["tags"] = "[.ranged]"
    if riders:
        weapon["riders"] = lst(riders)
    if monster.grips:
        weapon["grips"] = lst(monster.grips)
    monster.ordinals[entry["procedureOrdinal"]] = number
    monster.attacks.append((name, weapon, after))
    for i, (body, size) in enumerate(after):
        limit = f" (sizes := some .{size})" if size else ""
        out.reactions.append(f"Basic.onHit {monster.ident(monster.answers)} ⟨{monster.ident(0)}⟩ {number} {lst(body)}{limit}")
        monster.answers += 1
    if marks or uses:
        weapon["limited"] = "true"
    if marks or uses:
        first = 20 + 2 * number
        limited = "" if not (marks or uses) else f" {marks or '[]'} ({uses or 'none'})"
        out.actions.append(f"(strike {monster.ident(0)} {monster.ident(first)} {number}{limited})")
        word = f"srd-{record.word}.{monster.word(name)}"
        out.verbs += [(word, "action", monster.ident(first)), (word + "-again", "action", monster.ident(first + 1))]


def rider(dice, sides, flat, type_, needs=None, drains=False):
    return struct({"dice": f".dice (.flat {dice}) {sides}", "bonus": f".flat {int_(flat)}" if flat else None,
                   "type": f".fixed {type_}", "needs": needs, "drains": "true" if drains else None})


# Whom or what the other dice depend on, and the opposite.
WHEN = {"source_is_bloodied": (".source .bloodied", ".notSource .bloodied"), "target_is_bloodied": (".target .bloodied", ".notTarget .bloodied"),
        "target_is_grappled_by_source": (".held .grappled", ".notHeld .grappled")}


def alternatives(hit, riders, monster):
    """"4 (1d4 + 2) damage, or 6 (1d8 + 2) damage if the target is Bloodied": two packets that ask for opposite things."""
    other, type_ = hit["alternative"], damage_type(hit["damageType"], None)
    kind = other["when"].kind
    if kind == "source_moved_straight_toward_target":
        fact = charged(monster, other["when"])
        yes, no = f".told {fact}", f".untold {fact}"
    elif kind in WHEN:
        yes, no = WHEN[kind]
    else:
        raise Missing(f"onHit:damage_with_alternative({kind})")
    for node, needs in ((hit, no), (other, yes)):
        dice, sides, flat = printed_dice(node)
        riders.append(rider(dice, sides, flat, type_, f".if_ [{needs}]"))


def printed_dice(node):
    """Dice and the fixed part. The printed average has to fit them."""
    amount = node["amount"]
    if amount.kind != "fixed":
        raise Missing(f"amount:{amount.kind}")
    if "expr" not in amount:
        return 0, 1, amount["static"]
    e = amount["expr"]
    dice, sides, flat = e["dice"], e["dieSize"], e.get("flat", 0)
    if "static" in amount and amount["static"] != max(1, dice * (sides + 1) // 2 + flat):
        raise Missing("value:printed average", f"{dice}d{sides}{flat:+} is not {amount['static']} on average")
    return dice, sides, flat
