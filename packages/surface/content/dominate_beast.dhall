-- Dominate Beast — SRD 5.2.1 Spell, Level 4, Enchantment.
-- Sibling of Dominate Person. Same PARTIAL notes apply.
--
-- Duration tiers, in minutes: "Your Concentration can last longer with a
-- spell slot of level 5 (up to 10 minutes), 6 (up to 1 hour), or 7+ (up to
-- 8 hours)."

let dominateBeast =
      { kind = "spell"
      , id = "dominate_beast"
      , name = "Dominate Beast"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Dominate Beast"
          }

      , mechanics =
          { family = "activation"
          , level = 4
          , school = "enchantment"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 60 }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo =
                  { unit = "minute"
                  , amount = 1
                  , upcastTiers =
                      [ { atSlot = 5, amount = 10 }
                      , { atSlot = 6, amount = 60 }
                      , { atSlot = 7, amount = 480 }
                      ]
                  }
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "dominate_beast_target"
                    , label = "target"
                    , value =
                        { kind = "target"
                        , selection =
                            { mode = "one"
                            , typeFilter = [ "beast" ]
                            }
                        }
                    }
                , ability = "wis"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "apply_condition"
                    , condition = "charmed"
                    }
                , onSuccess = { kind = "none" }
                , repeatSaves =
                    [ { cadence = "on_target_takes_damage"
                      , onSuccess = "ends_on_target"
                      }
                    ]
                }
              ]
          }
      }

in  dominateBeast
