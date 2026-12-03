let FollowUpAttack : Type =
      { kind : Text
      , weapon : Text
      , attackRange : Text
      , target :
          { kind : Text
          , withinFeetOfFirstTarget : Natural
          , alsoWithin : Text
          , notAttackedThisTurn : Bool
          }
      , damageAbilityModifier : Text
      }

let HunterOption : Type =
      { id : Text
      , trigger :
          { kind : Text
          , on : Text
          , filter :
              { anyOf :
                  List
                    { attackSource : Text
                    , target : Optional Text
                    , turn : Optional Text
                    }
              }
          }
      , targetPredicate : Optional Text
      , usageLimit : { kind : Text }
      , damage :
          Optional
            { kind : Text
            , dice : { dice : Natural, dieSize : Natural }
            , damageType : Text
            }
      , followUpAttack : Optional FollowUpAttack
      }

let huntersPrey =
      { kind = "class_feature"
      , id = "ranger_hunters_prey"
      , name = "Hunter's Prey"
      , className = "ranger"
      , acquiredAtLevel = 3
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md:6817-6823" }

      , mechanics =
          { family = "hunters_prey"
          , choice =
              { kind = "choose_one", replaceOn = "short_or_long_rest" }
          , options =
            [ { id = "colossus_slayer"
              , trigger =
                  { kind = "attack_outcome"
                  , on = "attack_hit"
                  , filter.anyOf =
                    [ { attackSource = "weapon"
                      , target = Some "creature"
                      , turn = None Text
                      }
                    ]
                  }
              , targetPredicate = Some "missing_any_hit_points"
              , usageLimit = { kind = "once_per_turn" }
              , damage =
                  Some
                    { kind = "add_attack_damage_dice"
                    , dice = { dice = 1, dieSize = 8 }
                    , damageType = "same_as_attack"
                    }
              , followUpAttack = None FollowUpAttack
              }
            , { id = "horde_breaker"
              , trigger =
                  { kind = "attack_outcome"
                  , on = "attack_made"
                  , filter.anyOf =
                    [ { attackSource = "weapon"
                      , target = None Text
                      , turn = Some "your_turn"
                      }
                    ]
                  }
              , targetPredicate = None Text
              , usageLimit = { kind = "once_per_turn" }
              , damage =
                  None
                    { kind : Text
                    , dice : { dice : Natural, dieSize : Natural }
                    , damageType : Text
                    }
              , followUpAttack =
                  Some
                    { kind = "follow_up_attack"
                    , weapon = "same_weapon"
                    , attackRange = "any"
                    , target =
                        { kind = "different_creature_near_first_target"
                        , withinFeetOfFirstTarget = 5
                        , alsoWithin = "weapon_range"
                        , notAttackedThisTurn = True
                        }
                    , damageAbilityModifier = "added"
                    }
              }
            ] : List HunterOption
          }
      }

in  huntersPrey
