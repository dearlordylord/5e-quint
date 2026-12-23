let T = ./_stat_block_types.dhall

in  { challengeRating = 0.5
, id = "stat_block_worg"
, kind = "statBlock"
, name = "Worg"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:19096-19165" }
, statBlock =
  { abilityScores = { cha = 8, con = 13, dex = 13, int = 7, str = 16, wis = 11 }
  , ac.value = { kind = "literal", value = 13 }
  , actions =
    [ T.executable
        { procedureOrdinal = 1
        , procedure =
            T.meleeAttack
              { name = "Bite"
              , attackAbility = "str"
              , attackBonus = +5
              , reachFeet = 5
              , onHit =
                { first =
                    T.damage
                      { damageType = "piercing"
                      , dice = 1
                      , dieSize = 8
                      , flat = Some +3
                      , static = 7
                      }
                , rest = [ T.nextAttackRollAgainstTargetAdvantage ]
                }
              }
        }
    ]
  , alignment = { morality = "evil", order = "neutral" }
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Goblin", "Worg" ] }
    }
  , creatureType = "fey"
  , hp = { kind = "literal", value = 26 }
  , initiative = { modifier = 1, score = 11 }
  , passivePerception = 14
  , savingThrowModifiers =
    [ { ability = "cha", modifier = -1 }
    , { ability = "con", modifier = +1 }
    , { ability = "dex", modifier = +1 }
    , { ability = "int", modifier = -2 }
    , { ability = "str", modifier = +3 }
    , { ability = "wis", modifier = +0 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "large"
  , skillModifiers = [ { modifier = 4, skill = "perception" } ]
  , speeds = [ { feet = { kind = "literal", value = 50 }, kind = "walk" } ]
  }
}
