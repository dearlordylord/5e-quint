let T = ./_stat_block_types.dhall

in  { challengeRating = 30
, id = "stat_block_tarrasque"
, kind = "statBlock"
, name = "Tarrasque"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:16834-16939" }
, statBlock =
  { abilityScores =
    { cha = 11, con = 30, dex = 11, int = 3, str = 30, wis = 11 }
  , ac.value = { kind = "literal", value = 25 }
  , actions =
    [ { description = Some
          "The tarrasque makes one Bite attack and three other attacks, using Claw or Tail in any combination."
      , kind = "textOnly"
      , name = Some "Multiattack"
      , procedure =
          None
            { attackAbility : Text
            , attackBonus : { kind : Text, value : Natural }
            , attackType : Text
            , kind : Text
            , name : Text
            , onHit :
                List
                  { amount :
                      Optional
                        { expr :
                            { dice : Natural
                            , dieSize : Natural
                            , flat : Natural
                            }
                        , kind : Text
                        , static : Natural
                        }
                  , condition : Optional Text
                  , damageType : Optional Text
                  , kind : Text
                  , maxCreatureSize : Optional Text
                  }
            , reachFeet : Natural
            }
      , procedureOrdinal = 1
      , reason = Some "unsupported_action_shape"
      , resourceRefs = { kind = "none", ordinals = None (List Natural) }
      }
    , { description = Some
          "Melee Attack Roll: +19, reach 15 ft. Hit: 36 (4d12 + 10) Piercing damage, and the target has the Grappled condition (escape DC 20). Until the grapple ends, the target has the Restrained condition and can't teleport."
      , kind = "textOnly"
      , name = Some "Bite"
      , procedure =
          None
            { attackAbility : Text
            , attackBonus : { kind : Text, value : Natural }
            , attackType : Text
            , kind : Text
            , name : Text
            , onHit :
                List
                  { amount :
                      Optional
                        { expr :
                            { dice : Natural
                            , dieSize : Natural
                            , flat : Natural
                            }
                        , kind : Text
                        , static : Natural
                        }
                  , condition : Optional Text
                  , damageType : Optional Text
                  , kind : Text
                  , maxCreatureSize : Optional Text
                  }
            , reachFeet : Natural
            }
      , procedureOrdinal = 2
      , reason = Some "unsupported_action_shape"
      , resourceRefs = { kind = "none", ordinals = None (List Natural) }
      }
    , { description = None Text
      , kind = "executable"
      , name = None Text
      , procedure = Some
        { attackAbility = "str"
        , attackBonus = { kind = "literal", value = 19 }
        , attackType = "melee"
        , kind = "attack_roll"
        , name = "Claw"
        , onHit =
          [ { amount = Some
              { expr = { dice = 4, dieSize = 8, flat = 10 }
              , kind = "fixed"
              , static = 28
              }
            , condition = None Text
            , damageType = Some "slashing"
            , kind = "damage"
            , maxCreatureSize = None Text
            }
          ]
        , reachFeet = 15
        }
      , procedureOrdinal = 3
      , reason = None Text
      , resourceRefs = { kind = "none", ordinals = None (List Natural) }
      }
    , { description = None Text
      , kind = "executable"
      , name = None Text
      , procedure = Some
        { attackAbility = "str"
        , attackBonus = { kind = "literal", value = 19 }
        , attackType = "melee"
        , kind = "attack_roll"
        , name = "Tail"
        , onHit =
          [ { amount = Some
              { expr = { dice = 3, dieSize = 8, flat = 10 }
              , kind = "fixed"
              , static = 23
              }
            , condition = None Text
            , damageType = Some "bludgeoning"
            , kind = "damage"
            , maxCreatureSize = None Text
            }
          , { amount =
                None
                  { expr : { dice : Natural, dieSize : Natural, flat : Natural }
                  , kind : Text
                  , static : Natural
                  }
            , condition = Some "prone"
            , damageType = None Text
            , kind = "apply_condition_if_target_size_at_most"
            , maxCreatureSize = Some "huge"
            }
          ]
        , reachFeet = 30
        }
      , procedureOrdinal = 4
      , reason = None Text
      , resourceRefs = { kind = "none", ordinals = None (List Natural) }
      }
    , { description = Some
          "Constitution Saving Throw: DC 27, each creature and each object that isn't being worn or carried in a 150-foot Cone. Failure: 78 (12d12) Thunder damage, and the target has the Deafened and Frightened conditions until the end of its next turn. Success: Half damage only."
      , kind = "textOnly"
      , name = Some "Thunderous Bellow"
      , procedure =
          None
            { attackAbility : Text
            , attackBonus : { kind : Text, value : Natural }
            , attackType : Text
            , kind : Text
            , name : Text
            , onHit :
                List
                  { amount :
                      Optional
                        { expr :
                            { dice : Natural
                            , dieSize : Natural
                            , flat : Natural
                            }
                        , kind : Text
                        , static : Natural
                        }
                  , condition : Optional Text
                  , damageType : Optional Text
                  , kind : Text
                  , maxCreatureSize : Optional Text
                  }
            , reachFeet : Natural
            }
      , procedureOrdinal = 5
      , reason = Some "unsupported_action_shape"
      , resourceRefs = { kind = "some", ordinals = Some [ 1 ] }
      }
    ]
  , alignment = "unaligned"
  , bonusActions =
    [ { description =
          "Strength Saving Throw: DC 27, one Large or smaller creature Grappled by the tarrasque (it can have up to six creatures swallowed at a time). Failure: The target is swallowed, and the Grappled condition ends. A swallowed creature has the Blinded and Restrained conditions and can't teleport, it has Total Cover against attacks and other effects outside the tarrasque, and it takes 56 (16d6) Acid damage at the start of each of the tarrasque's turns. If the tarrasque takes 60 damage or more on a single turn from a creature inside it, the tarrasque must succeed on a DC 20 Constitution saving throw at the end of that turn or regurgitate all swallowed creatures, each of which falls in a space within 10 feet of the tarrasque and has the Prone condition. If the tarrasque dies, any swallowed creature no longer has the Restrained condition and can escape from the corpse using 20 feet of movement, exiting Prone."
      , kind = "textOnly"
      , name = "Swallow"
      , procedureOrdinal = 1
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    ]
  , communication.kind = "none"
  , creatureType = "monstrosity"
  , creatureTypeTags = [ "titan" ]
  , hp = { kind = "literal", value = 697 }
  , immunities =
    { conditions =
      [ "charmed", "deafened", "frightened", "paralyzed", "poisoned" ]
    , damageTypes = [ "fire", "poison" ]
    }
  , initiative = { modifier = 18, score = 28 }
  , legendaryActions =
    { entries =
      [ { description =
            "The tarrasque moves up to half its Speed, and it makes one Claw or Tail attack."
        , kind = "textOnly"
        , name = "Onslaught"
        , procedureOrdinal = 1
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      , { description =
            "The tarrasque moves up to its Speed. At the end of this movement, the tarrasque creates an instantaneous shock wave in a 60-foot Emanation originating from itself. Creatures in that area lose Concentration and, if Medium or smaller, have the Prone condition. The tarrasque can't take this action again until the start of its next turn."
        , kind = "textOnly"
        , name = "World-Shaking Movement"
        , procedureOrdinal = 2
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      ]
    , uses = { kind = "fixed", uses = 3 }
    }
  , passivePerception = 19
  , resistances =
    { damageTypes = [ "bludgeoning", "piercing", "slashing" ], kind = "fixed" }
  , resources =
    [ { limit = { kind = "recharge", minimumRoll = 5 }
      , ordinal = 1
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 9 }
    , { ability = "con", modifier = 10 }
    , { ability = "dex", modifier = 9 }
    , { ability = "int", modifier = 5 }
    , { ability = "str", modifier = 10 }
    , { ability = "wis", modifier = 9 }
    ]
  , senses = [ { kind = "blindsight", rangeFeet = 120 } ]
  , size = "gargantuan"
  , skillModifiers = [ { modifier = 9, skill = "perception" } ]
  , speeds =
    [ { feet = { kind = "literal", value = 60 }, kind = "walk" }
    , { feet = { kind = "literal", value = 40 }, kind = "burrow" }
    , { feet = { kind = "literal", value = 60 }, kind = "climb" }
    ]
  , traits =
    [ T.succeedOnFailedSave
          { name = "Legendary Resistance (6/Day)"
          , description =
              "If the tarrasque fails a saving throw, it can choose to succeed instead."
          , uses = T.fixedUses { uses = 6 }
          }
    , T.trait
          { name = "Magic Resistance"
          , description =
              "The tarrasque has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    , T.trait
          { name = "Reflective Carapace"
          , description =
              "If the tarrasque is targeted by a Magic Missile spell or a spell that requires a ranged attack roll, roll 1d6. On a 1–5, the tarrasque is unaffected. On a 6, the tarrasque is unaffected and reflects the spell, turning the caster into the target."
          , effectKind = None Text
          }
    , T.trait
          { name = "Siege Monster"
          , description =
              "The tarrasque deals double damage to objects and structures."
          , effectKind = None Text
          }
    ]
  }
}
