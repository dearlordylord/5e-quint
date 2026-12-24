let S = ./_stat_block_types.dhall

in  { challengeRating = 1
    , id = "stat_block_giant_toad"
    , kind = "statBlock"
    , name = "Giant Toad"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:3345-3421" }
    , statBlock =
      { abilityScores =
        { cha = 3, con = 13, dex = 13, int = 2, str = 15, wis = 10 }
      , ac.value = { kind = "literal", value = 11 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Bite"
                  , attackAbility = "str"
                  , attackBonus = +4
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 1
                          , dieSize = 6
                          , flat = Some +2
                          , static = 5
                          }
                    , rest =
                      [ S.damage
                          { damageType = "poison"
                          , dice = 2
                          , dieSize = 4
                          , flat = None Integer
                          , static = 5
                          }
                      , S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 12
                              , maxCreatureSize = Some "medium"
                              }
                          )
                      ]
                    }
                  }
            }
        , S.textOnly
            { procedureOrdinal = 2
            , name = "Swallow"
            , description =
                "The toad swallows a Medium or smaller target it is grappling. While swallowed, the target isn't Grappled but has the Blinded and Restrained conditions, and it has Total Cover against attacks and other effects outside the toad. In addition, the target takes 10 (3d6) Acid damage at the end of each of the toad's turns. The toad can have only one target swallowed at a time, and it can't use Bite while it has a swallowed target. If the toad dies, a swallowed creature is no longer Restrained and can escape from the corpse using 5 feet of movement, exiting with the Prone condition."
            , reason = "unsupported_procedure_family"
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 39 }
      , initiative = { modifier = +1, score = 11 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "str", modifier = +2 }
        , { ability = "dex", modifier = +1 }
        , { ability = "con", modifier = +1 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -4 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
      , size = "large"
      , speeds =
        [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
        , { feet = { kind = "literal", value = 30 }, kind = "swim" }
        ]
      , traits =
        [ S.trait
            { name = "Amphibious"
            , description = "The toad can breathe air and water."
            , effectKind = None Text
            }
        , S.trait
            { name = "Standing Leap"
            , description =
                "The toad's Long Jump is up to 20 feet and its High Jump is up to 10 feet with or without a running start."
            , effectKind = None Text
            }
        ]
      }
    }
