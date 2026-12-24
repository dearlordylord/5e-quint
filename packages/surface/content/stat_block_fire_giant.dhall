let T = ./_stat_block_types.dhall
in  { challengeRating = 9
    , id = "stat_block_fire_giant"
    , kind = "statBlock"
    , name = "Fire Giant"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:6137-6208" }
    , statBlock =
        { abilityScores = { str = 25, dex = 9, con = 23, int = 10, wis = 14, cha = 13 }
        , ac = { value = { kind = "literal", value = 18 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
            , T.executable
                { procedureOrdinal = 2
                , procedure = T.meleeAttack
                    { name = "Flame Sword"
                    , attackAbility = "str"
                    , attackBonus = +11
                    , reachFeet = 10
                    , onHit =
                        { first = T.damage { damageType = "slashing", dice = 4, dieSize = 6, flat = Some +7, static = 21 }, rest = [ T.damage { damageType = "fire", dice = 3, dieSize = 6, flat = None Integer, static = 10 } ] }
                    }
                }
            , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Hammer Throw", attackAbility = "str", attackBonus = +11, rangeFeet = { normal = 60, long = 240 }, ammunition = None Text, onHit = { first = T.damage { damageType = "bludgeoning", dice = 3, dieSize = 10, flat = Some +7, static = 23 }, rest = [ T.damage { damageType = "fire", dice = 1, dieSize = 8, flat = None Integer, static = 4 }, T.pushTarget { distance = T.upToFeet 15, maxCreatureSize = None Text }, T.nextAttackRollDisadvantage { expiresAt = T.targetNextTurnEnd } ] } } }
            ]
        , alignment = { order = "lawful", morality = "evil" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Giant" ] } }
        , creatureType = "giant"
        , hp = { kind = "literal", value = 162 }
        , initiative = { modifier = +3, score = 13 }
        , passivePerception = 16
        , savingThrowModifiers = [ { ability = "str", modifier = +7 }, { ability = "dex", modifier = +3 }, { ability = "con", modifier = +10 }, { ability = "int", modifier = +0 }, { ability = "wis", modifier = +2 }, { ability = "cha", modifier = +5 } ]
        , skillModifiers = [ { skill = "athletics", modifier = 11 }, { skill = "perception", modifier = 6 } ]
        , immunities = { conditions = None (List Text), damageTypes = Some [ "fire" ] }
        , size = "huge"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 30 }, hover = None Bool } ]
        }
    }
