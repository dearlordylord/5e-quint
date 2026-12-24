let T = ./_stat_block_types.dhall
in  { challengeRating = 4
    , id = "stat_block_ettin"
    , kind = "statBlock"
    , name = "Ettin"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:5976-6048" }
    , statBlock =
        { abilityScores = { str = 21, dex = 8, con = 17, int = 6, wis = 10, cha = 8 }
        , ac = { value = { kind = "literal", value = 12 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +1 } } ] } } }
            , T.executable
                { procedureOrdinal = 2
                , procedure = T.meleeAttack
                    { name = "Battleaxe"
                    , attackAbility = "str"
                    , attackBonus = +7
                    , reachFeet = 5
                    , onHit =
                        { first = T.damage { damageType = "slashing", dice = 2, dieSize = 8, flat = Some +5, static = 14 }, rest = [ T.conditionIfSize { condition = "prone", maxCreatureSize = "large" } ] }
                    }
                }
            , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Morningstar", attackAbility = "str", attackBonus = +7, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 8, flat = Some +5, static = 14 }, rest = [ T.nextAttackRollDisadvantage { expiresAt = T.targetNextTurnEnd } ] } } }
            ]
        , alignment = { order = "chaotic", morality = "evil" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Giant" ] } }
        , creatureType = "giant"
        , gear = [ { item = "Battleaxe" }, { item = "Morningstar" } ]
        , hp = { kind = "literal", value = 85 }
        , initiative = { modifier = -1, score = 9 }
        , passivePerception = 14
        , savingThrowModifiers = [ { ability = "str", modifier = +5 }, { ability = "dex", modifier = -1 }, { ability = "con", modifier = +3 }, { ability = "int", modifier = -2 }, { ability = "wis", modifier = +0 }, { ability = "cha", modifier = -1 } ]
        , skillModifiers = [ { skill = "perception", modifier = 4 } ]
        , immunities = { conditions = Some [ "blinded", "charmed", "deafened", "frightened", "stunned", "unconscious" ], damageTypes = None (List Text) }
        , senses = [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
        , size = "large"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 40 }, hover = None Bool } ]
        }
    }
