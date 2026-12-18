-- Spirit Guardians — SRD 5.2.1 Spell, Level 3, Conjuration.
-- Family: ongoing_effect. A self-origin 15-foot Emanation that moves with the
-- caster. The caster designates creatures it leaves unaffected at casting;
-- every other creature has its Speed halved in the Emanation and makes a
-- Wisdom save whenever the Emanation enters its space, it enters the
-- Emanation, or it ends its turn there, at most once per turn.
--
-- Radiant (good or neutral caster) or Necrotic (evil caster) is a choice the
-- table makes for the caster at casting: the engine has no alignment.
-- The spell lists no save when it is cast, unlike Moonbeam and Cloudkill,
-- whose areas save "when the ... appears".

let DamageTypeChoice =
      { kind : Text
      , holeId : Text
      , label : Text
      , value : { kind : Text, label : Text, options : List Text }
      }

let SaveDamage =
      { kind : Text
      , damageType : DamageTypeChoice
      , amount :
          { kind : Text
          , axis : Text
          , base : { dice : Natural, dieSize : Natural }
          , perLevel : { dice : Natural }
          , startingAtLevel : Natural
          }
      }

let OperationEffect =
      { kind : Text
      , numerator : Optional Natural
      , denominator : Optional Natural
      , ability : Optional Text
      , dc : Optional { kind : Text }
      , onFail : Optional SaveDamage
      , onSuccess : Optional { kind : Text }
      }

let defaultOperationEffect : OperationEffect =
      { kind = ""
      , numerator = None Natural
      , denominator = None Natural
      , ability = None Text
      , dc = None { kind : Text }
      , onFail = None SaveDamage
      , onSuccess = None { kind : Text }
      }

let Operation =
      { trigger : { kind : Text }
      , usageLimit : Optional { kind : Text, limitGroup : Optional Text }
      , effect : OperationEffect
      }

let defaultOperation : Operation =
      { trigger = { kind = "" }
      , usageLimit = None { kind : Text, limitGroup : Optional Text }
      , effect = defaultOperationEffect
      }

let sharedSaveLimit =
      { kind = "once_per_turn"
      , limitGroup = Some "spirit_guardians_save_per_turn"
      }

let damageType : DamageTypeChoice =
      { kind = "hole"
      , holeId = "spirit_guardians_damage_type"
      , label = "radiant (good or neutral caster) or necrotic (evil caster)"
      , value =
          { kind = "choice"
          , label = "radiant (good or neutral caster) or necrotic (evil caster)"
          , options = [ "radiant", "necrotic" ]
          }
      }

let saveGate =
      defaultOperationEffect
      //  { kind = "save_gate"
          , ability = Some "wis"
          , dc = Some { kind = "caster_spell_save_dc" }
          , onFail = Some
              { kind = "damage"
              , damageType
              , amount =
                  { kind = "linear_per_level"
                  , axis = "slot"
                  , base = { dice = 3, dieSize = 8 }
                  , perLevel = { dice = 1 }
                  , startingAtLevel = 3
                  }
              }
          , onSuccess = Some { kind = "half_damage" }
          }

let saveOn =
      \(trigger : Text) ->
        defaultOperation
        //  { trigger = { kind = trigger }
            , usageLimit = Some sharedSaveLimit
            , effect = saveGate
            }

let spiritGuardians =
      { kind = "spell"
      , id = "spirit_guardians"
      , name = "Spirit Guardians"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Spirit Guardians"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 3
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "self" }
          , components = { v = True, s = True, m = Some "a prayer scroll" }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 10 }
              }
          , attachment =
              { kind = "area"
              , shape = { kind = "emanation", radiusFeet = 15 }
              , origin = { kind = "self" }
              , unaffectedCreatures =
                  { designatedBy = "caster", designatedAt = "casting" }
              }
          , operations =
              [ defaultOperation
                //  { trigger = { kind = "passive" }
                    , effect =
                        defaultOperationEffect
                        //  { kind = "set_speed_ratio"
                            , numerator = Some 1
                            , denominator = Some 2
                            }
                    }
              , saveOn "on_area_moves_into_creature_space"
              , saveOn "on_creature_enters_area"
              , saveOn "on_creature_ends_turn_in_area"
              ]
          }
      }

in  spiritGuardians
