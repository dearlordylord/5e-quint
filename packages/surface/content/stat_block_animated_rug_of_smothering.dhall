let T = ./_stat_block_types.dhall
in  { challengeRating = 2
    , id = "stat_block_animated_rug_of_smothering"
    , kind = "statBlock"
    , name = "Animated Rug of Smothering"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:327-394" }
    , statBlock =
        { abilityScores = { cha = 1, con = 10, dex = 14, int = 1, str = 17, wis = 3 }
        , ac.value = { kind = "literal", value = 12 }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Smother", attackAbility = "str", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 2, dieSize = 6, flat = Some +3, static = 10 }, rest = [ T.grappleTarget (T.defaultGrappleTarget // { escapeDc = 13, maxCreatureSize = Some "medium", conditionWhileGrappled = Some "restrained", smothering = T.smothering { condition = "blinded", turnStartDamage = { damageType = "bludgeoning", dice = 2, dieSize = 6, flat = Some +3, static = 10 } } }) ] } } }
            ]
        , alignment = "unaligned"
        , communication = { kind = "none" }
        , creatureType = "construct"
        , hp = { kind = "literal", value = 27 }
        , immunities = { conditions = [ "charmed", "deafened", "exhaustion", "frightened", "paralyzed", "petrified", "poisoned" ], damageTypes = [ "poison", "psychic" ] }
        , initiative = { modifier = 4, score = 14 }
        , passivePerception = 6
        , savingThrowModifiers = [ { ability = "str", modifier = +3 }, { ability = "dex", modifier = +2 }, { ability = "con", modifier = +0 }, { ability = "int", modifier = -5 }, { ability = "wis", modifier = -4 }, { ability = "cha", modifier = -5 } ]
        , senses = [ { kind = "blindsight", rangeFeet = 60 } ]
        , size = "large"
        , speeds = [ { feet = { kind = "literal", value = 10 }, kind = "walk" } ]
        }
    }
