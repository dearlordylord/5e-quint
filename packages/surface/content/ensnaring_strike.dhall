-- Ensnaring Strike — SRD 5.2.1 Spell, level 1, Conjuration.
--
-- RAW (Spells/Descriptions-E-L#Ensnaring Strike):
--   "Bonus Action, which you take immediately after hitting a creature
--    with a weapon"
--   "As you hit the target, grasping vines appear on it, and it makes
--    a Strength saving throw. A Large or larger creature has Advantage
--    on this save."
--   "On a failed save, the target has the Restrained condition until
--    the spell ends. On a successful save, the vines shrivel away, and
--    the spell ends."
--   "While Restrained, the target takes 1d6 Piercing damage at the
--    start of each of its turns."
--   "The target or a creature within reach of it can take an action to
--    make a Strength (Athletics) check against your spell save DC. On a
--    success, the spell ends."

let DiceExpr : Type = { dice : Natural, dieSize : Natural }

let DiceExprDelta : Type = { dice : Natural, dieSize : Optional Natural }

let DiceAmount : Type =
      { kind : Text
      , expr : Optional DiceExpr
      , axis : Optional Text
      , base : Optional DiceExpr
      , perLevel : Optional DiceExprDelta
      , startingAtLevel : Optional Natural
      }

let Effect : Type =
      { kind : Text
      , condition : Optional Text
      , damageType : Optional Text
      , amount : Optional DiceAmount
      , actor : Optional Text
      , cost : Optional Text
      , method : Optional Text
      , outcome : Optional Text
      }

let restrained : Effect =
      { kind = "apply_condition"
      , condition = Some "restrained"
      , damageType = None Text
      , amount = None DiceAmount
      , actor = None Text
      , cost = None Text
      , method = None Text
      , outcome = None Text
      }

let escapeAction : Effect =
      { kind = "target_effect_escape_action"
      , condition = None Text
      , damageType = None Text
      , amount = None DiceAmount
      , actor = Some "target_or_creature_within_reach"
      , cost = Some "action"
      , method = Some "strength_athletics_against_spell_save_dc"
      , outcome = Some "end_current_spell"
      }

let endEffect : Effect =
      { kind = "end_current_effect"
      , condition = None Text
      , damageType = None Text
      , amount = None DiceAmount
      , actor = None Text
      , cost = None Text
      , method = None Text
      , outcome = None Text
      }

let piercingDamage : Effect =
      { kind = "damage"
      , condition = None Text
      , damageType = Some "piercing"
      , amount =
          Some
            { kind = "linear_per_level"
            , expr = None DiceExpr
            , axis = Some "slot"
            , base = Some { dice = 1, dieSize = 6 }
            , perLevel = Some { dice = 1, dieSize = Some 6 }
            , startingAtLevel = Some 1
            }
      , actor = None Text
      , cost = None Text
      , method = None Text
      , outcome = None Text
      }

let hitTarget =
      { kind = "hole"
      , holeId = "ensnaring_strike_hit_target"
      , label = "hit creature"
      , value =
          { kind = "target"
          , selection = { mode = "one" }
          }
      }

let ensnaringStrike =
      { kind = "spell"
      , id = "ensnaring_strike"
      , name = "Ensnaring Strike"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Ensnaring Strike"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 1
          , school = "conjuration"
          , castingTime =
              { kind = "bonus_action"
              , trigger =
                  { kind = "attack_outcome"
                  , on = "attack_hit"
                  , filter.anyOf =
                    [ { attackSource = "weapon", target = "creature" } ]
                  }
              }
          , range = { kind = "self" }
          , components = { v = True, s = False, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , attachment = hitTarget
          , initialPhase =
              { kind = "save_gate"
              , attachment = hitTarget
              , ability = "str"
              , dc = { kind = "caster_spell_save_dc" }
              , onFail =
                  { kind = "composite"
                  , effects = [ restrained, escapeAction ]
                  }
              , onSuccess = endEffect
              }
          , operations =
              [ { trigger = { kind = "on_attached_turn_start" }
                , effect = piercingDamage
                }
              ]
          }
      }

in  ensnaringStrike
