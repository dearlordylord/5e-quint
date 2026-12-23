let T = ./_stat_block_types.dhall
in  { challengeRating = 1
    , id = "stat_block_death_dog"
    , kind = "statBlock"
    , name = "Death Dog"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:4866-4935" }
    , statBlock =
        { abilityScores = { str = 15, dex = 14, con = 14, int = 3, wis = 13, cha = 6 }
        , ac = { value = { kind = "literal", value = 12 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +2 } }, rest = [] : List T.Dispatch } } }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Bite", attackAbility = "str", attackBonus = +4, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 4, flat = Some +2, static = 4 }, rest = [ T.targetSavingThrow { ability = "con", dc = 12, unaffectedCreatureTypes = None (List Text), elvesAreUnaffected = None Bool, onFail = T.conditionUntilTimedSave { condition = "poisoned", repeatsSaveEvery = { unit = "hour", amount = 24 }, hitPointMaximumDecrease = { dice = 1, dieSize = 10, static = 5 } }, onFailByFiveOrMore = None T.SavingThrowFailure } ] } } }
            ]
        , alignment = { order = "neutral", morality = "evil" }
        , communication = { kind = "none" }
        , creatureType = "monstrosity"
        , hp = { kind = "literal", value = 39 }
        , initiative = { modifier = +2, score = 12 }
        , passivePerception = 15
        , savingThrowModifiers = [ { ability = "str", modifier = +2 }, { ability = "dex", modifier = +2 }, { ability = "con", modifier = +2 }, { ability = "int", modifier = -4 }, { ability = "wis", modifier = +1 }, { ability = "cha", modifier = -2 } ]
        , immunities = { conditions = Some [ "blinded", "charmed", "deafened", "frightened", "stunned", "unconscious" ], damageTypes = None (List Text) }
        , senses = [ { kind = "darkvision", rangeFeet = 120, qualifier = None Text } ]
        , skillModifiers = [ { skill = "perception", modifier = 5 }, { skill = "stealth", modifier = 4 } ]
        , size = "medium"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 40 }, hover = None Bool } ]
        }
    }
