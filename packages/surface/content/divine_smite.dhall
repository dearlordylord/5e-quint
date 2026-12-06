-- Divine Smite — SRD 5.2.1 Spell, level 1, Evocation.
--
-- RAW (Spells/Descriptions-A-D#Divine Smite):
--   "Bonus Action, which you take immediately after hitting a target
--    with a Melee weapon or an Unarmed Strike"
--   "The target takes an extra 2d8 Radiant damage from the attack."
--   "The damage increases by 1d8 if the target is a Fiend or an
--    Undead."
--   "Using a Higher-Level Spell Slot. The damage increases by 1d8
--    for each spell slot level above 1."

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

let CreatureTypeCondition : Type =
      { kind : Text, types : List Text }

let Effect : Type =
      { kind : Text
      , when : Optional CreatureTypeCondition
      , damageType : Text
      , amount : DiceAmount
      }

let baseDamage : Effect =
      { kind = "damage"
      , when = None CreatureTypeCondition
      , damageType = "radiant"
      , amount =
          { kind = "linear_per_level"
          , expr = None DiceExpr
          , axis = Some "slot"
          , base = Some { dice = 2, dieSize = 8 }
          , perLevel = Some { dice = 1, dieSize = Some 8 }
          , startingAtLevel = Some 1
          }
      }

let fiendUndeadBonus : Effect =
      { kind = "conditional_bonus_damage"
      , when =
          Some
            { kind = "target_creature_type"
            , types = [ "fiend", "undead" ]
            }
      , damageType = "radiant"
      , amount =
          { kind = "fixed"
          , expr = Some { dice = 1, dieSize = 8 }
          , axis = None Text
          , base = None DiceExpr
          , perLevel = None DiceExprDelta
          , startingAtLevel = None Natural
          }
      }

let divineSmite =
      { kind = "spell"
      , id = "divine_smite"
      , name = "Divine Smite"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Divine Smite"
          }

      , mechanics =
          { family = "activation"
          , level = 1
          , school = "evocation"
          , castingTime =
              { kind = "bonus_action"
              , trigger =
                  { kind = "attack_outcome"
                  , on = "attack_hit"
                  , filter.anyOf =
                    [ { attackSource = "weapon"
                      , weaponUsage = Some "melee"
                      , target = None Text
                      }
                    , { attackSource = "unarmed_strike"
                      , weaponUsage = None Text
                      , target = None Text
                      }
                    ]
                  }
              }
          , range = { kind = "self" }
          , components = { v = True, s = False, m = False }
          , duration = { kind = "instantaneous" }
          , phases =
              [ { kind = "direct"
                , attachment =
                    { kind = "hole"
                    , holeId = "divine_smite_hit_target"
                    , label = "hit target"
                    , value =
                        { kind = "target"
                        , selection = { mode = "one" }
                        }
                    }
                , effects = [ baseDamage, fiendUndeadBonus ]
                }
              ]
          }
      }

in  divineSmite
