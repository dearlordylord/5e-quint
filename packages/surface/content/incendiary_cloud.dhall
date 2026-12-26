-- Incendiary Cloud — SRD 5.2.1 Spell, level 8, Conjuration.
-- Family: ongoing_effect, following the Cloudkill surface pattern.
--
-- RAW (Spells/Descriptions-E-L#Incendiary Cloud):
--   "A swirling cloud of embers and smoke fills a 20-foot-radius
--    Sphere centered on a point within range."
--   "When the cloud appears, each creature in it makes a Dexterity
--    saving throw, taking 10d8 Fire damage on a failed save or half
--    as much damage on a successful one."
--   "A creature must also make this save when the Sphere moves into
--    its space and when it enters the Sphere or ends its turn there."
--   "A creature makes this save only once per turn."
--
-- NOT EXPRESSED. "The cloud moves 10 feet away from you in a direction
-- you choose": `move_area` says it moves away from the caster, not that
-- the caster chooses the direction.
--
-- Area movement and strong-wind dispersal need table spatial and
-- environmental witnesses when an execution profile is built.

let fireDamage =
      { kind = "damage"
      , damageType = "fire"
      , amount = { kind = "fixed", expr = { dice = 10, dieSize = 8 } }
      }

let area =
      { kind = "hole"
      , holeId = "incendiary_cloud_point"
      , label = "cloud origin point"
      , value =
          { kind = "area"
          , shape = { kind = "sphere", radiusFeet = 20 }
          , origin = { kind = "point_within_range" }
          }
      }

let sharedSaveLimit =
      { kind = "once_per_turn"
      , limitGroup = Some "incendiary_cloud_save_per_turn"
      }

let OperationEffect =
      { kind : Text
      , ability : Optional Text
      , dc : Optional { kind : Text }
      , onFail : Optional
          { kind : Text
          , damageType : Text
          , amount : { kind : Text, expr : { dice : Natural, dieSize : Natural } }
          }
      , onSuccess : Optional { kind : Text }
      , distanceFeet : Optional Natural
      , direction : Optional Text
      }

let emptyEffect : OperationEffect =
      { kind = ""
      , ability = None Text
      , dc = None { kind : Text }
      , onFail = None { kind : Text, damageType : Text, amount : { kind : Text, expr : { dice : Natural, dieSize : Natural } } }
      , onSuccess = None { kind : Text }
      , distanceFeet = None Natural
      , direction = None Text
      }

let Operation =
      { trigger : { kind : Text }
      , usageLimit : Optional { kind : Text, limitGroup : Optional Text }
      , effect : OperationEffect
      }

let saveOn =
      \(trigger : Text) ->
        { trigger = { kind = trigger }
        , usageLimit = Some sharedSaveLimit
        , effect = emptyEffect //
            { kind = "save_gate"
            , ability = Some "dex"
            , dc = Some { kind = "caster_spell_save_dc" }
            , onFail = Some fireDamage
            , onSuccess = Some { kind = "half_damage" }
            }
        } : Operation

let incendiaryCloud =
      { kind = "spell"
      , id = "incendiary_cloud"
      , name = "Incendiary Cloud"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "Spells/Descriptions-E-L#Incendiary Cloud"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 8
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 150 }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              , earlyEnd = [ { kind = "area_dispersed_by_strong_wind" } ]
              }
          , attachment = area
          , initialPhase =
              { kind = "save_gate"
              , attachment = area
              , ability = "dex"
              , dc = { kind = "caster_spell_save_dc" }
              , onFail = fireDamage
              , onSuccess = { kind = "half_damage" }
              , usageLimit = sharedSaveLimit
              }
          , operations =
              [ { trigger = { kind = "passive" }
                , usageLimit = None { kind : Text, limitGroup : Optional Text }
                , effect = emptyEffect // { kind = "area_is_heavily_obscured" }
                }
              , { trigger = { kind = "on_caster_turn_start" }
                , usageLimit = None { kind : Text, limitGroup : Optional Text }
                , effect = emptyEffect //
                    { kind = "move_area"
                    , distanceFeet = Some 10
                    , direction = Some "away_from_caster"
                    }
                }
              , saveOn "on_area_moves_into_creature_space"
              , saveOn "on_creature_enters_area"
              , saveOn "on_creature_ends_turn_in_area"
              ]
          }
      }

in  incendiaryCloud
