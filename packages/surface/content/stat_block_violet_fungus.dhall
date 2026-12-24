let T = ./_stat_block_types.dhall
in  { challengeRating = 0.25
    , id = "stat_block_violet_fungus"
    , kind = "statBlock"
    , name = "Violet Fungus"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:6448-6516" }
    , statBlock =
        { abilityScores = { str = 3, dex = 1, con = 10, int = 1, wis = 3, cha = 1 }
        , ac = { value = { kind = "literal", value = 5 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +2 } }, rest = [] : List T.Dispatch } } }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Rotting Touch", attackAbility = "con", attackBonus = +2, reachFeet = 10, onHit = { first = T.damage { damageType = "necrotic", dice = 1, dieSize = 8, flat = None Integer, static = 4 }, rest = [] : List T.Effect } } }
            ]
        , alignment = "unaligned"
        , communication = { kind = "none" }
        , creatureType = "plant"
        , hp = { kind = "literal", value = 18 }
        , initiative = { modifier = -5, score = 5 }
        , passivePerception = 6
        , savingThrowModifiers = [ { ability = "str", modifier = -4 }, { ability = "dex", modifier = -5 }, { ability = "con", modifier = +0 }, { ability = "int", modifier = -5 }, { ability = "wis", modifier = -4 }, { ability = "cha", modifier = -5 } ]
        , immunities = { conditions = Some [ "blinded", "charmed", "deafened", "frightened" ], damageTypes = None (List Text) }
        , senses = [ { kind = "blindsight", rangeFeet = 30, qualifier = None Text } ]
        , size = "medium"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 5 }, hover = None Bool } ]
        }
    }
