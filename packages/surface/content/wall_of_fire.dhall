-- Wall of Fire — SRD 5.2.1 Spell, Level 4, Evocation.
-- Family: ongoing_effect.
--
-- RAW (Spells/Descriptions-W#Wall of Fire):
--   "You create a wall of fire on a solid surface within range. You can
--    make the wall up to 60 feet long, 20 feet high, and 1 foot thick,
--    or a ringed wall up to 20 feet in diameter, 20 feet high, and 1
--    foot thick. The wall is opaque and lasts for the duration."
--   "When the wall appears, each creature in its area makes a Dexterity
--    saving throw, taking 5d8 Fire damage on a failed save or half as
--    much damage on a successful one."
--   "One side of the wall, selected by you when you cast this spell,
--    deals 5d8 Fire damage to each creature that ends its turn within
--    10 feet of that side or inside the wall. A creature takes the same
--    damage when it enters the wall for the first time on a turn or
--    ends its turn there. The other side of the wall deals no damage."
--   "The damage increases by 1d8 for each spell slot level above 4."
--
-- Encoded:
--   • Area choice: a straight wall, or a ringed one. The ring is the wall
--     itself, not the Cylinder it stands around.
--   • Opaque: a passive block on line of sight.
--   • Appearance: Dexterity save, 5d8 Fire, half on a success.
--   • Entering the wall, for the first time on a turn: 5d8 Fire, no save.
--   • Ending a turn in the wall or within 10 feet of the side the caster
--     chose: 5d8 Fire, no save. It has no limit in common with entering, so
--     a creature that does both takes the damage twice (ASSUMPTIONS A152).
--   • Slot scaling: +1d8 per slot above 4 on every damage instance.

-- Dhall list elements share one type, so fields that only one element has
-- are Optional. `dhall-to-json --omit-empty` drops the None fields.
let ShapeOption : Type =
      { kind : Text
      , maxLengthFeet : Optional Natural
      , maxDiameterFeet : Optional Natural
      , maxHeightFeet : Natural
      , thicknessFeet : Natural
      }

let straightWall : ShapeOption =
      { kind = "wall_volume"
      , maxLengthFeet = Some 60
      , maxDiameterFeet = None Natural
      , maxHeightFeet = 20
      , thicknessFeet = 1
      }

let ringedWall : ShapeOption =
      { kind = "wall_ring"
      , maxLengthFeet = None Natural
      , maxDiameterFeet = Some 20
      , maxHeightFeet = 20
      , thicknessFeet = 1
      }

let wall =
      { kind = "hole"
      , holeId = "wall_of_fire_point"
      , label = "wall of fire"
      , value =
          { kind = "area"
          , shape = { kind = "choice", options = [ straightWall, ringedWall ] }
          , origin = { kind = "point_within_range" }
          }
      }

let DamageAmount : Type =
      { kind : Text
      , axis : Text
      , base : { dice : Natural, dieSize : Natural }
      , perLevel : { dice : Natural }
      , startingAtLevel : Natural
      }

let fireAmount : DamageAmount =
      { kind = "linear_per_level"
      , axis = "slot"
      , base = { dice = 5, dieSize = 8 }
      , perLevel = { dice = 1 }
      , startingAtLevel = 4
      }

let Trigger : Type =
      { kind : Text, distanceFeet : Optional Natural, side : Optional Text }

let Effect : Type =
      { kind : Text
      , damageType : Optional Text
      , amount : Optional DamageAmount
      }

let UsageLimit : Type = { kind : Text }

let Operation : Type =
      { trigger : Trigger, effect : Effect, usageLimit : Optional UsageLimit }

let opaque : Operation =
      { trigger =
          { kind = "passive"
          , distanceFeet = None Natural
          , side = None Text
          }
      , effect =
          { kind = "block_line_of_sight"
          , damageType = None Text
          , amount = None DamageAmount
          }
      , usageLimit = None UsageLimit
      }

let burnsWhen =
      \(trigger : Trigger) ->
      \(usageLimit : Optional UsageLimit) ->
        { trigger
        , effect =
            { kind = "damage"
            , damageType = Some "fire"
            , amount = Some fireAmount
            }
        , usageLimit
        } : Operation

let wallOfFire =
      { kind = "spell"
      , id = "wall_of_fire"
      , name = "Wall of Fire"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Wall of Fire"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 4
          , school = "evocation"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 120 }
          , components = { v = True, s = True, m = Some "a piece of charcoal" }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , attachment = wall
          , initialPhase =
              { kind = "save_gate"
              , attachment = wall
              , ability = "dex"
              , dc = { kind = "caster_spell_save_dc" }
              , onFail =
                  { kind = "damage"
                  , damageType = "fire"
                  , amount = fireAmount
                  }
              , onSuccess = { kind = "half_damage" }
              }
          , operations =
              [ opaque
              , burnsWhen
                  { kind = "on_creature_enters_area"
                  , distanceFeet = None Natural
                  , side = None Text
                  }
                  (Some { kind = "once_per_turn" })
              , burnsWhen
                  { kind = "on_creature_ends_turn_within_distance_of_area"
                  , distanceFeet = Some 10
                  , side = Some "chosen_at_casting"
                  }
                  (None UsageLimit)
              ]
          }
      }

in  wallOfFire
