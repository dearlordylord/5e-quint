-- Blade Barrier — SRD 5.2.1 Spell, level 6, Evocation.
--
-- RAW (Spells/Descriptions-A-D#Blade Barrier):
--   "The wall provides Three-Quarters Cover, and its space is
--    Difficult Terrain."
--   "Any creature in the wall's space makes a Dexterity saving throw,
--    taking 6d10 Force damage on a failed save or half as much damage
--    on a successful one."
--   "A creature also makes that save if it enters the wall's space or
--    ends its turn there. A creature makes that save only once per turn."
--
-- The appearance, entry, and end-of-turn saves share one turn limit.

let ShapeOption : Type =
      { kind : Text
      , maxLengthFeet : Optional Natural
      , maxDiameterFeet : Optional Natural
      , maxHeightFeet : Natural
      , thicknessFeet : Natural
      }

let lineOption : ShapeOption =
      { kind = "wall_volume"
      , maxLengthFeet = Some 100
      , maxDiameterFeet = None Natural
      , maxHeightFeet = 20
      , thicknessFeet = 5
      }

let ringOption : ShapeOption =
      { kind = "wall_ring"
      , maxLengthFeet = None Natural
      , maxDiameterFeet = Some 60
      , maxHeightFeet = 20
      , thicknessFeet = 5
      }

let areaShape =
      { kind = "choice"
      , options = [ lineOption, ringOption ]
      }

let forceDamage =
      { kind = "damage"
      , damageType = "force"
      , amount = { kind = "fixed", expr = { dice = 6, dieSize = 10 } }
      }

let sharedSaveLimit =
      { kind = "once_per_turn"
      , limitGroup = Some "blade_barrier_save_per_turn"
      }

let OperationEffect =
      { kind : Text
      , cover : Optional Text
      , ability : Optional Text
      , dc : Optional { kind : Text }
      , onFail : Optional
          { kind : Text
          , damageType : Text
          , amount : { kind : Text, expr : { dice : Natural, dieSize : Natural } }
          }
      , onSuccess : Optional { kind : Text }
      }

let emptyEffect : OperationEffect =
      { kind = ""
      , cover = None Text
      , ability = None Text
      , dc = None { kind : Text }
      , onFail = None { kind : Text, damageType : Text, amount : { kind : Text, expr : { dice : Natural, dieSize : Natural } } }
      , onSuccess = None { kind : Text }
      }

let Operation =
      { trigger : { kind : Text }
      , effect : OperationEffect
      , usageLimit : Optional { kind : Text, limitGroup : Optional Text }
      }

let passive =
      \(effect : OperationEffect) ->
        { trigger = { kind = "passive" }
        , effect
        , usageLimit = None { kind : Text, limitGroup : Optional Text }
        } : Operation

let saveOn =
      \(trigger : Text) ->
        { trigger = { kind = trigger }
        , effect = emptyEffect //
            { kind = "save_gate"
            , ability = Some "dex"
            , dc = Some { kind = "caster_spell_save_dc" }
            , onFail = Some forceDamage
            , onSuccess = Some { kind = "half_damage" }
            }
        , usageLimit = Some sharedSaveLimit
        } : Operation

let wallAttachment =
      { kind = "hole"
      , holeId = "blade_barrier_wall"
      , label = "blade wall"
      , value =
          { kind = "area"
          , shape = areaShape
          , origin = { kind = "point_within_range" }
          }
      }

let bladeBarrier =
      { kind = "spell"
      , id = "blade_barrier"
      , name = "Blade Barrier"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "Spells/Descriptions-A-D#Blade Barrier"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 6
          , school = "evocation"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 90 }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 10 }
              }
          , attachment = wallAttachment
          , initialPhase =
              { kind = "save_gate"
              , attachment = wallAttachment
              , ability = "dex"
              , dc = { kind = "caster_spell_save_dc" }
              , onFail = forceDamage
              , onSuccess = { kind = "half_damage" }
              , usageLimit = sharedSaveLimit
              }
          , operations =
              [ passive (emptyEffect // { kind = "area_is_difficult_terrain" })
              , passive (emptyEffect // { kind = "grant_cover", cover = Some "three_quarters" })
              , saveOn "on_creature_enters_area"
              , saveOn "on_creature_ends_turn_in_area"
              ]
          }
      }

in  bladeBarrier
