-- Phantasmal Killer - SRD 5.2.1 Spell, level 4, Illusion.
--
-- RAW (spells.md, "Phantasmal Killer"):
--   "The target makes a Wisdom saving throw. On a failed save, the target
--    takes 4d10 Psychic damage and has Disadvantage on ability checks and
--    attack rolls for the duration. On a successful save, the target takes
--    half as much damage, and the spell ends."
--   "For the duration, the target makes a Wisdom saving throw at the end of
--    each of its turns. On a failed save, it takes the Psychic damage again.
--    On a successful save, the spell ends."
--   "Using a Higher-Level Spell Slot. The damage increases by 1d10 for each
--    spell slot level above 4."
--
-- The frightening image only the target sees is the table's to describe.

let Amount : Type =
      { kind : Text
      , axis : Text
      , base : { dice : Natural, dieSize : Natural }
      , perLevel : { dice : Natural }
      , startingAtLevel : Natural
      }

let FailedSaveEffect : Type =
      { kind : Text
      , damageType : Optional Text
      , amount : Optional Amount
      , mode : Optional Text
      , on : Optional (List Text)
      }

let psychicDamage : FailedSaveEffect =
      { kind = "damage"
      , damageType = Some "psychic"
      , amount = Some
          { kind = "linear_per_level"
          , axis = "slot"
          , base = { dice = 4, dieSize = 10 }
          , perLevel = { dice = 1 }
          , startingAtLevel = 4
          }
      , mode = None Text
      , on = None (List Text)
      }

let checkAndAttackDisadvantage : FailedSaveEffect =
      { kind = "modify_roll_advantage"
      , damageType = None Text
      , amount = None Amount
      , mode = Some "disadvantage"
      , on = Some [ "ability_check", "attack_roll" ]
      }

let phantasmalKiller =
      { kind = "spell"
      , id = "phantasmal_killer"
      , name = "Phantasmal Killer"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Phantasmal Killer"
          }
      , mechanics =
          { family = "activation"
          , level = 4
          , school = "illusion"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 120 }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "phantasmal_killer_target"
                    , label = "one creature you can see"
                    , value =
                        { kind = "target"
                        , selection = { mode = "one" }
                        }
                    }
                , ability = "wis"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "composite"
                    , effects = [ psychicDamage, checkAndAttackDisadvantage ]
                    }
                , onSuccess = { kind = "half_damage" }
                , repeatSaves =
                    [ { cadence = "end_of_target_turn"
                      , onSuccess = "ends_on_target"
                      , onFailAgain = psychicDamage
                      }
                    ]
                }
              ]
          }
      }

in  phantasmalKiller
