-- Giant Insect — SRD 5.2.1 Spell, Level 4, Conjuration.
-- Family: spawned_creature.
--
-- The Giant Insect stat block ships inline with the spell; AC, HP, the
-- number of attacks of its Multiattack and its attacks' damage scale with
-- the spell's level. The giant centipede, spider or wasp is a cast-time
-- choice. Only the wasp has a Fly Speed, only the spider has Web Bolt and
-- only the centipede has a Bonus Action, Venomous Spew, so each mode option
-- supplies the speeds, the actions and the Bonus Actions.

-- Dhall wants one type for every damage amount and for every hit effect.
let Scaling =
      { kind : Text
      , axis : Text
      , base : { dice : Natural, dieSize : Natural, flat : Natural }
      , perLevel : { flat : Natural }
      , startingAtLevel : Natural
      }

let Fixed = { kind : Text, expr : { dice : Natural, dieSize : Natural } }

let Amount = < Scaling : Scaling | Fixed : Fixed >

let Expiration = { kind : Text }

let HitEffect =
      < Damage : { kind : Text, damageType : Text, amount : Amount }
      | SpeedZero : { kind : Text, expiresAt : Expiration }
      >

-- The dice plus 3 plus the spell's level, from level 4
let diceAndSpellLevel =
      \(dieSize : Natural) ->
        Amount.Scaling
          { kind = "linear_per_level"
          , axis = "slot"
          , base = { dice = 1, dieSize, flat = 7 }
          , perLevel = { flat = 1 }
          , startingAtLevel = 4
          }

let Attack =
      { name : Text
      , attackAbility : Text
      , attackType : Text
      , attackBonus : { kind : Text, source : Text }
      , reachFeet : Optional Natural
      , rangeFeet : Optional { normal : Natural, long : Natural }
      , onHit : List HitEffect
      }

let spellAttack = { kind = "caster_derived", source = "spell_attack_mod" }

let poisonJab
    : Attack
    = { name = "Poison Jab"
      , attackAbility = "spellcasting"
      , attackType = "melee"
      , attackBonus = spellAttack
      , reachFeet = Some 10
      , rangeFeet = None { normal : Natural, long : Natural }
      , onHit =
          [ HitEffect.Damage
              { kind = "damage"
              , damageType = "piercing"
              , amount = diceAndSpellLevel 6
              }
          , HitEffect.Damage
              { kind = "damage"
              , damageType = "poison"
              , amount =
                  Amount.Fixed
                    { kind = "fixed", expr = { dice = 1, dieSize = 4 } }
              }
          ]
      }

let webBolt
    : Attack
    = { name = "Web Bolt"
      , attackAbility = "spellcasting"
      , attackType = "ranged"
      , attackBonus = spellAttack
      , reachFeet = None Natural
      , rangeFeet = Some { normal = 60, long = 60 }
      , onHit =
          [ HitEffect.Damage
              { kind = "damage"
              , damageType = "bludgeoning"
              , amount = diceAndSpellLevel 10
              }
          , HitEffect.SpeedZero
              { kind = "reduce_speed_to_zero"
              , expiresAt = { kind = "source_next_turn_start" }
              }
          ]
      }

let Save =
      { name : Text
      , ability : Text
      , dc : { kind : Text }
      , target : { kind : Text, rangeFeet : Natural, visibility : Text }
      , onFail : { kind : Text, condition : Text, duration : Text }
      , onSuccess : { kind : Text }
      }

let BonusActions = { saves : List Save }

let venomousSpew
    : BonusActions
    = { saves =
          [ { name = "Venomous Spew"
            , ability = "con"
            , dc = { kind = "caster_spell_save_dc" }
            , target =
                { kind = "one_creature_in_range"
                , rangeFeet = 10
                , visibility = "creature_can_see"
                }
            , onFail =
                { kind = "apply_condition"
                , condition = "poisoned"
                , duration = "start_of_source_next_turn"
                }
            , onSuccess = { kind = "none" }
            }
          ]
      }

let actionsWith =
      \(attackNames : List Text) ->
      \(attacks : List Attack) ->
        { multiattacks =
            [ { name = "Multiattack"
              , dispatches =
                  [ { anyOf = attackNames
                    , count = { kind = "half_spell_level", rounding = "down" }
                    }
                  ]
              }
            ]
        , attacks
        }

let speed =
      \(kind : Text) -> { kind, feet = { kind = "literal", value = 40 } }

let giantInsect =
      { kind = "spell"
      , id = "giant_insect"
      , name = "Giant Insect"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Giant Insect; spells.md:2749-2822"
          }
      , mechanics =
          { family = "spawned_creature"
          , level = 4
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 60 }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 10 }
              }
          , placement =
              { kind = "visible_unoccupied_space_within_range"
              , chooser = "caster"
              }
          , creature =
              { kind = "inline"
              , statBlock =
                  { displayName = "Giant Insect"
                  , size = "large"
                  , creatureType = "beast"
                  , ac =
                      -- 11 + the spell's level
                      { kind = "linear_per_level"
                      , axis = "slot"
                      , base = 15
                      , perLevel = 1
                      , startingAtLevel = 4
                      }
                  , hp =
                      { kind = "linear_per_level"
                      , axis = "slot"
                      , base = 30
                      , perLevel = 10
                      , startingAtLevel = 4
                      }
                  , speeds = [ speed "walk", speed "climb" ]
                  , abilityScores =
                      { str = 17
                      , dex = 13
                      , con = 15
                      , int = 4
                      , wis = 14
                      , cha = 3
                      }
                  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
                  , languages = "caster_languages"
                  , traits =
                      [ { name = "Spider Climb"
                        , description =
                            "The insect can climb difficult surfaces, including along ceilings, without needing to make an ability check."
                        }
                      ]
                  }
              }
          , mode =
              { label = "giant insect"
              , options =
                  [ { id = "centipede"
                    , displayName = "Giant Centipede"
                    , overrides =
                        { speeds = [ speed "walk", speed "climb" ]
                        , actions = actionsWith [ "Poison Jab" ] [ poisonJab ]
                        , bonusActions = Some venomousSpew
                        }
                    }
                  , { id = "spider"
                    , displayName = "Giant Spider"
                    , overrides =
                        { speeds = [ speed "walk", speed "climb" ]
                        , actions =
                            actionsWith
                              [ "Poison Jab", "Web Bolt" ]
                              [ poisonJab, webBolt ]
                        , bonusActions = None BonusActions
                        }
                    }
                  , { id = "wasp"
                    , displayName = "Giant Wasp"
                    , overrides =
                        { speeds =
                            [ speed "walk", speed "climb", speed "fly" ]
                        , actions = actionsWith [ "Poison Jab" ] [ poisonJab ]
                        , bonusActions = None BonusActions
                        }
                    }
                  ]
              }
          , control =
              { initiative = "shared_with_caster"
              , turnOrder = "immediately_after_caster"
              , commandCost = { kind = "no_action_required" }
              , defaultBehavior = "dodge_and_avoid"
              }
          , dismissal = { onZeroHp = "disappears", onSpellEnd = "disappears" }
          }
      }

in  giantInsect
