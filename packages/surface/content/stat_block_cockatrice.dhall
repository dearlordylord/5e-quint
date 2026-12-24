let T = ./_stat_block_types.dhall
in  { challengeRating = 0.5
    , id = "stat_block_cockatrice"
    , kind = "statBlock"
    , name = "Cockatrice"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:3985-4051" }
    , statBlock =
        { abilityScores = { str = 6, dex = 12, con = 12, int = 2, wis = 13, cha = 5 }
        , ac = { value = { kind = "literal", value = 11 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Petrifying Bite", attackAbility = "dex", attackBonus = +3, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 4, flat = Some +1, static = 3 }, rest = [ T.targetSavingThrow { ability = "con", dc = 11, unaffectedCreatureTypes = None (List Text), elvesAreUnaffected = None Bool, onFail = T.conditionUntilRepeatedSave { condition = "restrained", onSecondFailure = { condition = "petrified", duration = { unit = "hour", amount = 24 } } }, onFailByFiveOrMore = None T.SavingThrowFailure } ] } } }
            ]
        , alignment = "unaligned"
        , communication = { kind = "none" }
        , creatureType = "monstrosity"
        , hp = { kind = "literal", value = 22 }
        , initiative = { modifier = +1, score = 11 }
        , passivePerception = 11
        , savingThrowModifiers = [ { ability = "str", modifier = -2 }, { ability = "dex", modifier = +1 }, { ability = "con", modifier = +1 }, { ability = "int", modifier = -4 }, { ability = "wis", modifier = +1 }, { ability = "cha", modifier = -3 } ]
        , immunities = { conditions = Some [ "petrified" ], damageTypes = None (List Text) }
        , senses = [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
        , size = "small"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 20 }, hover = None Bool }, { kind = "fly", feet = { kind = "literal", value = 40 }, hover = None Bool } ]
        }
    }
