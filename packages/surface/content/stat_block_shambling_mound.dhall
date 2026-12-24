let T = ./_stat_block_types.dhall

in  { challengeRating = 5
    , id = "stat_block_shambling_mound"
    , kind = "statBlock"
    , name = "Shambling Mound"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:14981-15059" }
    , statBlock =
      { abilityScores = { cha = 5, con = 16, dex = 8, int = 5, str = 18, wis = 10 }
      , ac.value = { kind = "literal", value = 15 }
      , actions =
        [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The shambling mound makes three Charged Tendril attacks. It can replace one attack with a use of Engulf.", reason = "unsupported_action_shape" }
        , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Charged Tendril", attackAbility = "str", attackBonus = +7, reachFeet = 10, onHit = { first = T.damage { damageType = "bludgeoning", dice = 1, dieSize = 6, flat = Some +4, static = 7 }, rest = [ T.damage { damageType = "lightning", dice = 2, dieSize = 4, flat = None Integer, static = 5 }, T.pullTarget { distance = T.exactlyFeet 5, maxCreatureSize = Some "medium" } ] } } }
        , T.textOnly { procedureOrdinal = 3, name = "Engulf", description = "Strength Saving Throw: DC 15, one Medium or smaller creature within 5 feet. Failure: The target is pulled into the shambling mound's space and has the Grappled condition (escape DC 14). Until the grapple ends, the target has the Blinded and Restrained conditions, and it takes 10 (3d6) Lightning damage at the start of each of its turns. When the shambling mound moves, the Grappled target moves with it, costing it no extra movement. The shambling mound can have only one creature Grappled by this action at a time.", reason = "unsupported_action_shape" }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "plant"
      , hp = { kind = "literal", value = 110 }
      , immunities =
        { conditions = [ "deafened", "exhaustion" ], damageTypes = [ "lightning" ] }
      , initiative = { modifier = -1, score = 9 }
      , passivePerception = 10
      , resistances = { damageTypes = [ "cold", "fire" ], kind = "fixed" }
      , savingThrowModifiers =
        [ { ability = "cha", modifier = -3 }
        , { ability = "con", modifier = +3 }
        , { ability = "dex", modifier = -1 }
        , { ability = "int", modifier = -3 }
        , { ability = "str", modifier = +4 }
        , { ability = "wis", modifier = +0 }
        ]
      , senses = [ { kind = "blindsight", rangeFeet = 60 } ]
      , size = "large"
      , skillModifiers = [ { modifier = 3, skill = "stealth" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
        , { feet = { kind = "literal", value = 20 }, kind = "swim" }
        ]
      , traits =
        [ { description =
              "Whenever the shambling mound is subjected to Lightning damage, it regains a number of Hit Points equal to the Lightning damage dealt."
          , name = "Lightning Absorption"
          }
        ]
      }
    }
