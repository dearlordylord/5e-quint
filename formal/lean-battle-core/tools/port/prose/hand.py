"""What 40 entries say, written by hand from the prose before the output of the parser was looked at. `sample.json` names them (seed 20261224).

`procedure`: the intermediate form. `lean`: pieces that have to stand in the Lean records of the entry, and `ops`, how many operations its bodies
have; or a string: why Lean cannot say it. `handcheck.py` compares. An entry is never changed here to fit the parser: see README.md, "The check by hand"."""


def dmg(static, dice, sides, flat, type_):
    return {"kind": "damage", "amount": {"kind": "fixed", "expr": {"dice": dice, "dieSize": sides, **({"flat": flat} if flat else {})}, "static": static}, "damageType": type_}


def lit(n):
    return {"kind": "literal", "value": n}


def dc(n):
    return {"kind": "fixed", "dc": n}


def times(n, *ordinals):
    return {"count": lit(n), **({"procedureOrdinal": ordinals[0]} if len(ordinals) == 1 else {"procedureOrdinals": list(ordinals)})}


HALF, NONE, PRONE = {"kind": "half_damage"}, {"kind": "none"}, {"kind": "apply_condition", "condition": "prone"}
SHAPES = "another shape"
MOVE_ATTACK = {"kind": "make_attack", "ordinals": [2], "besides": [{"kind": "movement", "says": "The dragon moves up to half its Speed"}]}


def gale(n):
    return {"procedure": {"kind": "save_with_effects", "ability": "dex", "dc": dc(n), "targets": {"count": "each", "area": {"kind": "line", "lengthFeet": 60, "widthFeet": 10}},
                          "onFail": [dmg(14, 4, 6, 0, "cold"), {"kind": "forced_movement", "direction": "away", "feet": 30}],
                          "onSuccess": [{"kind": "half_damage", "only": True}], "oncePerRound": True},
            "lean": [".othersTurn", "legendary := 1", "scope := .round", "targeting := .creatures everybody",
                     "shared := [{ dice := .dice (.flat 4) 6, type := .fixed .cold }]", f"body := [{{ op := .saveDamage .dex (.flat {n}) }}]"], "ops": 1}


def parry(n):
    return {"procedure": {"kind": "reaction", "trigger": {"kind": "hit_by_attack_roll", "melee": True, "whileHoldingWeapon": True},
                          "response": [{"kind": "ac_against_the_attack", "amount": n}]},
            "lean": ["trigger := .attackHit", "role := .target", "reactions := 1", "melee := true", f"op := .adjust .lower (.dice (.flat 0) 1) [.flat {n}]"], "ops": 1}


def pounce():
    return {"procedure": MOVE_ATTACK, "lean": ["Basic.legendary", " 0 with", ".othersTurn"], "ops": 0}


HAND = {
    ("aboleth", "Multiattack"): {
        "procedure": {"kind": "multiattack_with_options", "dispatches": [times(2, 2)], "uses": [{"ordinals": [3, 4]}]}, "lean": "Tentacle has no translation"},
    ("aboleth", "Tentacle"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(9), "reachFeet": 15, "attackAbility": "str", "onHit": [
            dmg(12, 2, 6, 5, "bludgeoning"), {"kind": "if_target_size_at_most", "maxCreatureSize": "large", "effects": [
                {"kind": "conditions", "conditions": ["grappled"], "escapeDc": 14, "heldBy": "from one of four tentacles"}]}]},
        "lean": "held by some of its limbs"},
    ("adult_brass_dragon", "Pounce"): pounce(),
    ("adult_silver_dragon", "Cold Gale"): gale(19),
    ("ancient_brass_dragon", "Blazing Light"): {
        "procedure": {"kind": "cast", "spells": [{"spellId": "scorching_ray", "castAtLevel": 3}]}, "lean": "scorching_ray, which has no translation"},
    ("ancient_bronze_dragon", "Pounce"): pounce(),
    ("ancient_copper_dragon", "Multiattack"): {
        "procedure": {"kind": "multiattack_with_options", "dispatches": [times(3, 2)], "replacements": [
            {"attacks": 1, "with": [{"ordinal": 4}, {"spell": {"spellId": "mind_spike", "castAtLevel": 5}}]}]},
        "lean": ["multiattack := [[0], [0], [0"], "ops": 0},
    ("ancient_copper_dragon", "Giggling Magic"): {
        "procedure": {"kind": "save_with_effects", "ability": "cha", "dc": dc(21), "targets": {"count": "one", "visible": True, "withinFeet": 120}, "onFail": [
            dmg(31, 9, 6, 0, "psychic"), {"kind": "roll_modifier", "of": "ability_checks_and_attack_rolls", "minusDie": 8, "expiresAt": {"kind": "target_next_turn_end"}}],
            "onSuccess": [NONE], "oncePerRound": True},
        "lean": "a modifier of some rolls for a while"},
    ("ancient_silver_dragon", "Cold Gale"): gale(23),
    ("bearded_devil", "Beard"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(5), "reachFeet": 5, "attackAbility": "str", "onHit": [
            dmg(7, 1, 8, 3, "piercing"), {"kind": "conditions", "conditions": ["poisoned"], "expiresAt": {"kind": "source_next_turn_start"},
                                          "whileItLasts": [{"kind": "no_healing"}]}]},
        "lean": "prevent_hit_point_regain"},
    ("bearded_devil", "Multiattack"): {"procedure": {"kind": "multiattack", "dispatches": [times(1, 2), times(1, 3)]}, "lean": "neither attack has a translation"},
    ("bugbear_stalker", "Quick Grapple"): {
        "procedure": {"kind": "save_with_effects", "ability": "dex", "dc": dc(13), "targets": {"count": "one", "maxCreatureSize": "medium", "visible": True, "withinFeet": 10},
                      "onFail": [{"kind": "conditions", "conditions": ["grappled"], "escapeDc": 13}], "onSuccess": [NONE]},
        "lean": ["bonusActions := 1", "targeting := .creatures 1", "targetRequires := [.sizeUpTo .medium]", "op := .saveRoll .dex (.flat 13)", "guard := .notSaved",
                 "conditions := [.grappled]", "dc := .flat 13", "expiry := .never"], "ops": 2},
    ("doppelganger", "Slam"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(6), "reachFeet": 5, "advantageWhen": {"kind": "first_round"}, "attackAbility": "dex",
                      "onHit": [dmg(11, 2, 6, 4, "bludgeoning")]},
        "lean": "advantageWhen"},
    ("erinyes", "Multiattack"): {
        "procedure": {"kind": "multiattack_with_options", "dispatches": [times(3, 2)], "uses": [{"ordinals": [3], "optional": True}]},   # `can use`: without `optional` at first, see README.md
        "lean": ["multiattack := [[0], [0], [0]]"], "ops": 0},
    ("erinyes", "Parry"): parry(4),
    ("ettercap", "Reel"): {
        "procedure": {"kind": "movement", "steps": [{"kind": "movement", "says":
            "The ettercap pulls one creature within 30 feet of itself that is Restrained by its Web Strand up to 25 feet straight toward itself"}]},
        "lean": ["bonusActions := 1", "targeting := .self", "body := []"], "ops": 0},
    ("fire_elemental", "Burn"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(6), "reachFeet": 5, "attackAbility": "dex",
                      "onHit": [dmg(10, 2, 6, 3, "fire"), {"kind": "burning"}]}, "lean": "burning"},
    ("gladiator", "Shield Bash"): {
        "procedure": {"kind": "save_with_effects", "ability": "str", "dc": dc(15), "targets": {"count": "one", "withinFeet": 5, "visible": True}, "onFail": [
            dmg(9, 2, 4, 4, "bludgeoning"), {**PRONE, "kind": "apply_condition_if_target_size_at_most", "maxCreatureSize": "medium"}], "onSuccess": [NONE]},
        "lean": "size of the target after a save"},
    ("horned_devil", "Hurl Flame"): {
        "procedure": {"kind": "attack_roll", "attackType": "ranged", "attackBonus": lit(8), "rangeFeet": {"normal": 150, "long": 150}, "attackAbility": "cha",
                      "onHit": [dmg(26, 5, 8, 4, "fire"), {"kind": "ignored", "why": "objects are not part of the model"}]},
        "lean": ["diceCount := 5", "diceSides := 8", "ability := .cha", "damageType := .fire", "toHit := some 8", "flat := some 4", "tags := [.ranged]"], "ops": 0},
    ("knight", "Parry"): parry(2),
    ("mage", "Protective Magic (3/Day)"): {
        "procedure": {"kind": "cast", "spells": [{"spellId": "counterspell"}, {"spellId": "shield"}], "asReaction": True},
        "lean": ["Dnd.Content.Counterspell.reaction 0 .int", "Dnd.Content.Shield.reaction", ".innate"], "ops": 0},
    ("mammoth", "Trample"): {
        "procedure": {"kind": "save_with_effects", "ability": "dex", "dc": dc(18), "targets": {"count": "one", "withinFeet": 5, "anyCondition": ["prone"]},
                      "onFail": [dmg(29, 4, 10, 7, "bludgeoning")], "onSuccess": [HALF]},
        "lean": ["bonusActions := 1", "targeting := .creatures 1", "targetRequires := [.has .prone]",
                 "shared := [{ dice := .dice (.flat 4) 10, bonus := .flat 7, type := .fixed .bludgeoning }]", "body := [{ op := .saveDamage .dex (.flat 18) }]"], "ops": 1},
    ("merfolk_skirmisher", "Ocean Spear"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee_or_ranged", "attackBonus": lit(2), "reachFeet": 5, "rangeFeet": {"normal": 20, "long": 60}, "attackAbility": "str",
                      "onHit": [dmg(3, 1, 6, 0, "piercing"), dmg(2, 1, 4, 0, "cold"), {"kind": "speed", "change": -10, "expiresAt": {"kind": "target_next_turn_end"}},
                                {"kind": "ignored", "why": "objects are not part of the model"}]},
        "lean": "modify_speed"},
    ("merrow", "Harpoon"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee_or_ranged", "attackBonus": lit(6), "reachFeet": 5, "rangeFeet": {"normal": 20, "long": 60}, "attackAbility": "str",
                      "onHit": [dmg(11, 2, 6, 4, "piercing"), {"kind": "if_target_size_at_most", "maxCreatureSize": "large", "effects": [
                          {"kind": "forced_movement", "direction": "toward", "feet": 15}]}]},
        "lean": ["diceCount := 2", "diceSides := 6", "ability := .str", "damageType := .piercing", "toHit := some 6", "flat := some 4"], "ops": 0},
    ("merrow", "Multiattack"): {"procedure": {"kind": "multiattack", "dispatches": [times(2, 2, 3, 4)]}, "lean": ["multiattack := [[0, 1, 2], [0, 1, 2]]"], "ops": 0},
    ("nalfeshnee", "Teleport"): {
        "procedure": {"kind": "movement", "steps": [{"kind": "movement", "says": "The nalfeshnee teleports up to 120 feet to an unoccupied space it can see"}]},
        "lean": ["{ actions := 1 }", "targeting := .self", "body := []"], "ops": 0},
    ("otyugh", "Multiattack"): {"procedure": {"kind": "multiattack", "dispatches": [times(1, 2), times(2, 3)]}, "lean": "the attacks have no translation"},
    ("purple_worm", "Bite"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(14), "reachFeet": 10, "attackAbility": "str", "onHit": [
            dmg(22, 3, 8, 9, "piercing"), {"kind": "if_target_size_at_most", "maxCreatureSize": "large", "effects": [
                {"kind": "conditions", "conditions": ["grappled", "restrained"], "escapeDc": 19}]}]},
        "lean": ["diceCount := 3", "diceSides := 8", "ability := .str", "damageType := .piercing", "toHit := some 14", "flat := some 9",
                 "(sizes := some .large)", "conditions := [.grappled, .restrained]", "dc := .flat 19"], "ops": 1},
    ("quasit", "Rend"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(5), "reachFeet": 5, "attackAbility": "dex", "onHit": [
            dmg(5, 1, 4, 3, "slashing"), {"kind": "apply_condition", "condition": "poisoned", "expiresAt": {"kind": "source_next_turn_start"}}]},
        "lean": ["diceCount := 1", "diceSides := 4", "ability := .dex", "damageType := .slashing", "toHit := some 5", "flat := some 3",
                 "conditions := [.poisoned]", "expiry := .startOfSource 1"], "ops": 1},
    ("quasit", "Shape-Shift"): {
        "procedure": {"kind": "shape_shift", "forms": ["a bat (Speed 10 ft., Fly 40 ft.)", "a centipede (40 ft., Climb 40 ft.)", "a toad (40 ft., Swim 40 ft.)"]}, "lean": SHAPES},
    ("roper", "Multiattack"): {
        "procedure": {"kind": "multiattack_with_options", "dispatches": [times(2, 3), times(2, 2)], "uses": [{"ordinals": [4]}]}, "lean": "Tentacle has no translation"},
    ("sea_hag", "Death Glare"): {
        "procedure": {"kind": "save_with_effects", "ability": "wis", "dc": dc(11), "targets": {"count": "one", "anyCondition": ["frightened"], "visible": True, "withinFeet": 30},
                      "onFail": [{"kind": "at_most_hit_points", "hitPoints": 20, "effects": [{"kind": "drop_to_zero"}], "otherwise": [dmg(13, 3, 8, 0, "psychic")]}],
                      "onSuccess": [NONE]},
        "lean": "Hit Points of the target"},
    ("sphinx_of_lore", "Mind-Rending Roar"): {
        "procedure": {"kind": "save_with_effects", "ability": "wis", "dc": dc(16), "targets": {"count": "each", "enemies": True, "area": {"kind": "emanation", "radiusFeet": 300}},
                      "onFail": [dmg(35, 10, 6, 0, "psychic"), {"kind": "apply_condition", "condition": "incapacitated", "expiresAt": {"kind": "source_next_turn_start"}}],
                      "onSuccess": [NONE]},
        "lean": ["{ actions := 1 }", "scope := .recharge 5", "targeting := .creatures everybody", "shared := [{ dice := .dice (.flat 10) 6, type := .fixed .psychic }]",
                 "op := .saveDamage .wis (.flat 16) (half := false)", "guard := .notSaved", "conditions := [.incapacitated]", "expiry := .startOfSource 1"], "ops": 2},
    ("stone_golem", "Force Bolt"): {
        "procedure": {"kind": "attack_roll", "attackType": "ranged", "attackBonus": lit(9), "rangeFeet": {"normal": 120, "long": 120}, "attackAbility": "con",
                      "onHit": [dmg(22, 4, 10, 0, "force")]},
        "lean": ["diceCount := 4", "diceSides := 10", "ability := .con", "damageType := .force", "toHit := some 9", "flat := some 0", "tags := [.ranged]"], "ops": 0},
    ("swarm_of_bats", "Bites"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(4), "reachFeet": 5, "attackAbility": "dex", "onHit": [
            {"kind": "damage_unless", "amount": {"kind": "fixed", "expr": {"dice": 2, "dieSize": 4}, "static": 5}, "damageType": "piercing", "when": {"kind": "source_bloodied"},
             "otherwise": {"kind": "fixed", "expr": {"dice": 1, "dieSize": 4}, "static": 2}}]},
        "lean": "other dice under a condition"},
    ("tough_boss", "Multiattack"): {"procedure": {"kind": "multiattack", "dispatches": [times(2, 2, 3)]}, "lean": ["multiattack := [[0, 1], [0, 1]]"], "ops": 0},
    ("vampire", "Grave Strike (Vampire Form Only)"): {
        "procedure": {"kind": "attack_roll", "attackType": "melee", "attackBonus": lit(9), "reachFeet": 5, "attackAbility": "str", "onlyInForm": "Vampire", "onHit": [
            dmg(8, 1, 8, 4, "bludgeoning"), dmg(7, 2, 6, 0, "necrotic"), {"kind": "if_target_size_at_most", "maxCreatureSize": "large", "effects": [
                {"kind": "conditions", "conditions": ["grappled"], "escapeDc": 14, "heldBy": "from one of two hands"}]}]},
        "lean": "held by some of its limbs, and only in one form"},
    ("vampire", "Multiattack (Vampire Form Only)"): {
        "procedure": {"kind": "multiattack_with_options", "dispatches": [times(2, 2)], "uses": [{"ordinals": [3]}], "onlyInForm": "Vampire"}, "lean": "only in one form"},
    ("vampire_spawn", "Bite"): {
        "procedure": {"kind": "save_with_effects", "ability": "con", "dc": dc(14), "targets": {"count": "one", "withinFeet": 5, "willing": True,
                      "anyCondition": ["grappled", "incapacitated", "restrained"]}, "onFail": [
            dmg(5, 1, 4, 3, "piercing"), dmg(10, 3, 6, 0, "necrotic"), {"kind": "decrease_hit_point_maximum", "byDamageOf": "necrotic"},
            {"kind": "source_heals", "by": "that_damage"}], "onSuccess": [NONE]},
        "lean": "willing, or one of several conditions; healing by the damage"},
    ("weretiger", "Shape-Shift"): {
        "procedure": {"kind": "shape_shift", "forms": ["a Large tiger-humanoid hybrid", "a Large tiger"]}, "lean": SHAPES},
}
