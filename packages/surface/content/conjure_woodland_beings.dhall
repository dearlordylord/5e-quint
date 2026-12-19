-- Conjure Woodland Beings — SRD 5.2.1 Spell, Level 4, Conjuration.
-- Family: ongoing_effect. A self-origin 10-foot Emanation that moves with the
-- caster. Whenever the Emanation enters the space of a creature the caster
-- can see, or such a creature enters the Emanation or ends its turn there,
-- the caster can force it to make a Wisdom save, at most once per turn, for
-- 5d8 Force damage or half on a success. The caster can take the Disengage
-- action as a Bonus Action for the duration.
--
-- The three save triggers share one once-per-turn limit group, as Spirit
-- Guardians' do. "You can force" is the save_gate's
-- caster_may_force_target_save application. The Disengage option is a Bonus
-- Action the caster spends on the spell, taking the Disengage action, as Gust
-- of Wind's Bonus Action changes its Line's direction.

let DamageEffect =
      { kind : Text
      , damageType : Text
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
      , ability : Optional Text
      , dc : Optional { kind : Text }
      , onFail : Optional DamageEffect
      , onSuccess : Optional { kind : Text }
      , targetVisibility : Optional Text
      , saveApplication : Optional { kind : Text }
      , action : Optional Text
      , cost : Optional Text
      }

let defaultOperationEffect : OperationEffect =
      { kind = ""
      , ability = None Text
      , dc = None { kind : Text }
      , onFail = None DamageEffect
      , onSuccess = None { kind : Text }
      , targetVisibility = None Text
      , saveApplication = None { kind : Text }
      , action = None Text
      , cost = None Text
      }

let Trigger = { kind : Text, cost : Optional { kind : Text } }

let Operation =
      { trigger : Trigger
      , usageLimit : Optional { kind : Text, limitGroup : Optional Text }
      , effect : OperationEffect
      }

let defaultOperation : Operation =
      { trigger = { kind = "", cost = None { kind : Text } }
      , usageLimit = None { kind : Text, limitGroup : Optional Text }
      , effect = defaultOperationEffect
      }

let sharedSaveLimit =
      { kind = "once_per_turn"
      , limitGroup = Some "conjure_woodland_beings_save_per_turn"
      }

let saveGate =
      defaultOperationEffect
      //  { kind = "save_gate"
          , ability = Some "wis"
          , dc = Some { kind = "caster_spell_save_dc" }
          , onFail = Some
              { kind = "damage"
              , damageType = "force"
              , amount =
                  { kind = "linear_per_level"
                  , axis = "slot"
                  , base = { dice = 5, dieSize = 8 }
                  , perLevel = { dice = 1 }
                  , startingAtLevel = 5
                  }
              }
          , onSuccess = Some { kind = "half_damage" }
          , targetVisibility = Some "caster_can_see"
          , saveApplication = Some { kind = "caster_may_force_target_save" }
          }

let saveOn =
      \(trigger : Text) ->
        defaultOperation
        //  { trigger = { kind = trigger, cost = None { kind : Text } }
            , usageLimit = Some sharedSaveLimit
            , effect = saveGate
            }

let conjureWoodlandBeings =
      { kind = "spell"
      , id = "conjure_woodland_beings"
      , name = "Conjure Woodland Beings"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Conjure Woodland Beings"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 4
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "self" }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 10 }
              }
          , attachment =
              { kind = "area"
              , shape = { kind = "emanation", radiusFeet = 10 }
              , origin = { kind = "self" }
              }
          , operations =
              [ saveOn "on_area_moves_into_creature_space"
              , saveOn "on_creature_enters_area"
              , saveOn "on_creature_ends_turn_in_area"
              , defaultOperation
                //  { trigger =
                        { kind = "on_caster_spends_action"
                        , cost = Some { kind = "bonus_action" }
                        }
                    , effect =
                        defaultOperationEffect
                        //  { kind = "take_standard_action"
                            , action = Some "disengage"
                            , cost = Some "included_in_effect"
                            }
                    }
              ]
          }
      }

in  conjureWoodlandBeings
