let S = ./_stat_block_types.dhall

in  { challengeRating = 0.25
    , id = "stat_block_giant_owl"
    , kind = "statBlock"
    , name = "Giant Owl"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:2888-2965" }
    , statBlock =
      { abilityScores =
        { cha = 10, con = 12, dex = 15, int = 10, str = 13, wis = 14 }
      , ac.value = { kind = "literal", value = 12 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Talons"
                  , attackAbility = "dex"
                  , attackBonus = +4
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "slashing"
                          , dice = 1
                          , dieSize = 10
                          , flat = Some +2
                          , static = 7
                          }
                    , rest = [] : List S.Effect
                    }
                  }
            }
        -- SRD animals.md:2963–2965 prints no save DC.
        , S.executable
            { procedureOrdinal = 2
            , procedure = S.spellcasting
                { name = "Spellcasting", ability = "wis"
                , spellSaveDc = None { kind : Text, dc : Natural }
                , spellAttackBonus = None { kind : Text, value : Integer }
                , components = Some { v = False, s = False, m = False }
                , groups =
                  { first = S.atWill { spells = { first = S.spellRef { spellId = "detect_evil_and_good", count = None Natural, castAtLevel = None Natural }, rest = [ S.spellRef { spellId = "detect_magic", count = None Natural, castAtLevel = None Natural } ] } }
                  , rest = [ S.limited { resourceOrdinals = { first = 1, rest = [] : List Natural }, spells = { first = S.spellRef { spellId = "clairvoyance", count = None Natural, castAtLevel = None Natural }, rest = [] : List S.SpellRef } } ]
                  }
                }
            }
        ]
      , alignment = { morality = "neutral", order = "neutral" }
      , communication =
        { kind = "spoken_and_understood"
        , languages = { kind = "named", languages = [ "Celestial" ] }
        , additionallyUnderstoodButCannotSpeak = Some
          { kind = "named", languages = [ "Common", "Elvish", "Sylvan" ] }
        }
      , creatureType = "celestial"
      , hp = { kind = "literal", value = 19 }
      , initiative = { modifier = +2, score = 12 }
      , passivePerception = 16
      , resistances =
        { damageTypes = [ "necrotic", "radiant" ], kind = "fixed" }
      , savingThrowModifiers =
        [ { ability = "str", modifier = +1 }
        , { ability = "dex", modifier = +2 }
        , { ability = "con", modifier = +1 }
        , { ability = "int", modifier = +0 }
        , { ability = "wis", modifier = +4 }
        , { ability = "cha", modifier = +0 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 120 } ]
      , size = "large"
      , skillModifiers =
        [ { modifier = +6, skill = "perception" }
        , { modifier = +6, skill = "stealth" }
        ]
      , speeds =
        [ { feet = { kind = "literal", value = 5 }, kind = "walk" }
        , { feet = { kind = "literal", value = 60 }, kind = "fly" }
        ]
      , traits =
        [ S.trait
            { name = "Flyby"
            , description =
                "The owl doesn't provoke an Opportunity Attack when it flies out of an enemy's reach."
            , effectKind = Some "flying_does_not_provoke_opportunity_attacks"
            }
        ]
      , resources =
        [ S.resource
            { ordinal = 1, ownership = "shared", limit = S.daily { uses = 1 } }
        ]
      }
    }
