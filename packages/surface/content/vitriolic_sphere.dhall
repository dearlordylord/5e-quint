-- Vitriolic Sphere - SRD 5.2.1 Spell, level 4, Evocation.
--
-- RAW (Spells/Descriptions-S-Z#Vitriolic Sphere):
--   "You point at a location within range, and a glowing, 1-foot-diameter
--    ball of acid streaks there and explodes in a 20-foot-radius Sphere.
--    Each creature in that area makes a Dexterity saving throw. On a failed
--    save, a creature takes 10d4 Acid damage and another 5d4 Acid damage at
--    the end of its next turn. On a successful save, a creature takes half
--    the initial damage only."
--   "Using a Higher-Level Spell Slot. The initial damage increases by 2d4
--    for each spell slot level above 4."
--
-- The failed save's second damage is a damage atom timed
-- "end_of_next_turn" (as Acid Arrow's hit). half_damage halves the initial
-- damage; a success never deals the timed damage.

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

let DamageEffect : Type =
      { kind : Text
      , damageType : Text
      , amount : DiceAmount
      , timing : Optional Text
      }

let initialDamage : DamageEffect =
      { kind = "damage"
      , damageType = "acid"
      , amount =
          { kind = "linear_per_level"
          , expr = None DiceExpr
          , axis = Some "slot"
          , base = Some { dice = 10, dieSize = 4 }
          , perLevel = Some { dice = 2, dieSize = None Natural }
          , startingAtLevel = Some 4
          }
      , timing = None Text
      }

let laterDamage : DamageEffect =
      { kind = "damage"
      , damageType = "acid"
      , amount =
          { kind = "fixed"
          , expr = Some { dice = 5, dieSize = 4 }
          , axis = None Text
          , base = None DiceExpr
          , perLevel = None DiceExprDelta
          , startingAtLevel = None Natural
          }
      , timing = Some "end_of_next_turn"
      }

let vitriolicSphere =
      { kind = "spell"
      , id = "vitriolic_sphere"
      , name = "Vitriolic Sphere"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Vitriolic Sphere"
          }
      , mechanics =
          { family = "activation"
          , level = 4
          , school = "evocation"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 150 }
          , components = { v = True, s = True, m = "a drop of bile" }
          , duration = { kind = "instantaneous" }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "vitriolic_sphere_point"
                    , label = "point of explosion"
                    , value =
                        { kind = "area"
                        , shape = { kind = "sphere", radiusFeet = 20 }
                        , origin = { kind = "point_within_range" }
                        }
                    }
                , ability = "dex"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "composite"
                    , effects = [ initialDamage, laterDamage ]
                    }
                , onSuccess = { kind = "half_damage" }
                }
              ]
          }
      }

in  vitriolicSphere
