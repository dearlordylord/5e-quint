let S = ./_stat_block_types.dhall

in  { challengeRating = 0.25
    , id = "stat_block_giant_centipede"
    , kind = "statBlock"
    , name = "Giant Centipede"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:2009-2074" }
    , statBlock =
      { abilityScores =
        { cha = 3, con = 12, dex = 14, int = 1, str = 5, wis = 7 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ S.executable { procedureOrdinal = 1, procedure = S.meleeAttack { name = "Bite", attackAbility = "dex", attackBonus = +4, reachFeet = 5, onHit = { first = S.damage { damageType = "piercing", dice = 1, dieSize = 4, flat = Some +2, static = 4 }, rest = [ S.applyCondition { condition = "poisoned", expiresAt = S.sourceNextTurnStart } ] } } }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 9 }
      , initiative = { modifier = +2, score = 12 }
      , passivePerception = 8
      , savingThrowModifiers =
        [ { ability = "str", modifier = -3 }
        , { ability = "dex", modifier = +2 }
        , { ability = "con", modifier = +1 }
        , { ability = "int", modifier = -5 }
        , { ability = "wis", modifier = -2 }
        , { ability = "cha", modifier = -4 }
        ]
      , senses = [ { kind = "blindsight", rangeFeet = 30 } ]
      , size = "small"
      , speeds =
        [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
        , { feet = { kind = "literal", value = 30 }, kind = "climb" }
        ]
      }
    }
