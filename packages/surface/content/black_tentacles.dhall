-- Black Tentacles — SRD 5.2.1 Spell, level 4, Conjuration.
--
-- RAW (Spells / Descriptions A-D / Black Tentacles):
--   "Squirming, ebony tentacles fill a 20-foot square on ground that you
--    can see within range. For the duration, these tentacles turn the
--    ground in that area into Difficult Terrain."
--   "Each creature in that area makes a Strength saving throw. On a failed
--    save, it takes 3d6 Bludgeoning damage, and it has the Restrained
--    condition until the spell ends. A creature also makes that save if it
--    enters the area or ends it turn there. A creature makes that save only
--    once per turn."
--   "A Restrained creature can take an action to make a Strength
--    (Athletics) check against your spell save DC, ending the condition on
--    itself on a success."
--
-- The area is a two-dimensional ground square, not a Cube. The damage does
-- not scale with the spell slot. That the caster must see the ground is
-- checked at casting by the battle runtime: an area origin has no field for
-- it, as for Call Lightning.

let DcSource : Type = { kind : Text }

let casterSpellSaveDc : DcSource = { kind = "caster_spell_save_dc" }

let DiceAmount : Type =
      { kind : Text, expr : { dice : Natural, dieSize : Natural } }

let Component : Type =
      { kind : Text
      , amount : Optional DiceAmount
      , damageType : Optional Text
      , condition : Optional Text
      , duration : Optional Text
      }

let noComponent =
      { amount = None DiceAmount
      , damageType = None Text
      , condition = None Text
      , duration = None Text
      }

let crushingDamage : Component =
      noComponent
        //  { kind = "damage"
            , amount = Some
              { kind = "fixed", expr = { dice = 3, dieSize = 6 } }
            , damageType = Some "bludgeoning"
            }

let restrainedUntilSpellEnds : Component =
      noComponent
        //  { kind = "apply_condition"
            , condition = Some "restrained"
            , duration = Some "spell_duration"
            }

let SaveOutcome : Type = { kind : Text, effects : Optional (List Component) }

let Effect : Type =
      { kind : Text
      , ability : Optional Text
      , skill : Optional Text
      , dc : Optional DcSource
      , onFail : Optional SaveOutcome
      , onSuccess : Optional { kind : Text }
      , onPass : Optional { kind : Text, condition : Text }
      }

let noEffect =
      { ability = None Text
      , skill = None Text
      , dc = None DcSource
      , onFail = None SaveOutcome
      , onSuccess = None { kind : Text }
      , onPass = None { kind : Text, condition : Text }
      }

let tentacleSave : Effect =
      noEffect
        //  { kind = "save_gate"
            , ability = Some "str"
            , dc = Some casterSpellSaveDc
            , onFail = Some
              { kind = "composite"
              , effects = Some [ crushingDamage, restrainedUntilSpellEnds ]
              }
            , onSuccess = Some { kind = "none" }
            }

let difficultTerrain : Effect =
      noEffect // { kind = "area_is_difficult_terrain" }

let escapeCheck : Effect =
      noEffect
        //  { kind = "ability_check_gate"
            , ability = Some "str"
            , skill = Some "athletics"
            , dc = Some casterSpellSaveDc
            , onPass = Some
              { kind = "remove_condition", condition = "restrained" }
            }

let tentacleArea =
      { kind = "hole"
      , holeId = "black_tentacles_square"
      , label = "writhing tentacles"
      , value =
          { kind = "area"
          , shape = { kind = "ground_square", sideFeet = 20 }
          , origin = { kind = "point_within_range" }
          }
      }

let UsageLimit : Type = { kind : Text, limitGroup : Text }

let sharedSaveLimit : UsageLimit =
      { kind = "once_per_turn", limitGroup = "black_tentacles_save_per_turn" }

let Trigger : Type = { kind : Text, cost : Optional { kind : Text } }

let Predicate : Type = { kind : Text, condition : Text }

let Operation : Type =
      { trigger : Trigger
      , predicate : Optional Predicate
      , effect : Effect
      , usageLimit : Optional UsageLimit
      }

let recurringSave =
      \(trigger : Text) ->
        { trigger = { kind = trigger, cost = None { kind : Text } }
        , predicate = None Predicate
        , effect = tentacleSave
        , usageLimit = Some sharedSaveLimit
        }

let blackTentacles =
      { kind = "spell"
      , id = "black_tentacles"
      , name = "Black Tentacles"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Black Tentacles"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 4
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 90 }
          , components = { v = True, s = True, m = Some "a tentacle" }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , attachment = tentacleArea
          , initialPhase =
              tentacleSave
                //  { attachment = tentacleArea
                    , usageLimit = sharedSaveLimit
                    }
          , operations =
              [ { trigger = { kind = "passive", cost = None { kind : Text } }
                , predicate = None Predicate
                , effect = difficultTerrain
                , usageLimit = None UsageLimit
                }
              , recurringSave "on_creature_enters_area"
              , recurringSave "on_creature_ends_turn_in_area"
              , { trigger =
                    { kind = "on_affected_creature_spends_action"
                    , cost = Some { kind = "action" }
                    }
                , predicate = Some
                  { kind = "has_condition", condition = "restrained" }
                , effect = escapeCheck
                , usageLimit = None UsageLimit
                }
              ] : List Operation
          }
      }

in  blackTentacles
