let T = ./_stat_block_types.dhall

in  { challengeRating = 1
, id = "stat_block_sphinx_of_wonder"
, kind = "statBlock"
, name = "Sphinx of Wonder"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:15897-15976" }
, statBlock =
  { abilityScores =
    { cha = 11, con = 13, dex = 17, int = 15, str = 6, wis = 12 }
  , ac.value = { kind = "literal", value = 13 }
  , actions =
    [ { kind = "executable"
      , procedure =
        { attackAbility = "dex"
        , attackBonus = { kind = "literal", value = 5 }
        , attackType = "melee"
        , kind = "attack_roll"
        , name = "Rend"
        , onHit =
          [ { amount =
              { expr = { dice = 1, dieSize = 4, flat = Some 3 }
              , kind = "fixed"
              , static = 5
              }
            , damageType = "slashing"
            , kind = "damage"
            }
          , { amount =
              { expr = { dice = 2, dieSize = 6, flat = None Natural }
              , kind = "fixed"
              , static = 7
              }
            , damageType = "radiant"
            , kind = "damage"
            }
          ]
        , reachFeet = 5
        }
      , procedureOrdinal = 1
      , resourceRefs.kind = "none"
      }
    ]
  , alignment = { morality = "good", order = "lawful" }
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Celestial", "Common" ] }
    }
  , creatureType = "celestial"
  , hp = { kind = "literal", value = 24 }
  , initiative = { modifier = 3, score = 13 }
  , passivePerception = 11
  , savingThrowModifiers =
    [ { ability = "str", modifier = -2 }
    , { ability = "dex", modifier = +3 }
    , { ability = "con", modifier = +1 }
    , { ability = "int", modifier = +2 }
    , { ability = "wis", modifier = +1 }
    , { ability = "cha", modifier = +0 }
    ]
  , reactions =
    [ { description =
          "Trigger: The sphinx or another creature within 30 feet makes an ability check or a saving throw. Response: The sphinx adds 2 to the roll."
      , kind = "textOnly"
      , name = "Burst of Ingenuity"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = [ 1 ] }
      }
    ]
  , resistances =
    { damageTypes = [ "necrotic", "psychic", "radiant" ], kind = "fixed" }
  , resources =
    [ { limit = { kind = "daily", uses = 2 }
      , ordinal = 1
      , ownership = "shared"
      }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "tiny"
  , skillModifiers =
    [ { modifier = 4, skill = "arcana" }
    , { modifier = 4, skill = "religion" }
    , { modifier = 5, skill = "stealth" }
    ]
  , speeds =
    [ { feet = { kind = "literal", value = 20 }, kind = "walk" }
    , { feet = { kind = "literal", value = 40 }, kind = "fly" }
    ]
  , traits =
    [ T.trait
          { name = "Magic Resistance"
          , description =
              "The sphinx has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some
              "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    ]
  }
}
