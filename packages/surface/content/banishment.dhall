-- Banishment — SRD 5.2.1 Spell, level 4, Abjuration.
--
-- RAW (Spells / Descriptions A-D / Banishment):
--   "One creature that you can see within range must succeed on a
--    Charisma saving throw or be transported to a harmless demiplane
--    for the duration. While there, the target has the Incapacitated
--    condition. When the spell ends, the target reappears in the space
--    it left or in the nearest unoccupied space if that space is
--    occupied."
--   "If the target is an Aberration, a Celestial, an Elemental, a Fey,
--    or a Fiend, the target doesn't return if the spell lasts for 1
--    minute. The target is instead transported to a random location on
--    a plane (GM's choice) associated with its creature type."
--   "Using a Higher-Level Spell Slot. You can target one additional
--    creature for each spell slot level above 4."
--
-- The failed save transports the creature (transport_exile) and gives it the
-- Incapacitated condition for as long as it is there. The creature types that
-- don't return after the full duration are in `afterFullDuration`; which plane
-- they go to, and where, is the GM's choice.
--
-- The table places a creature that comes back: in the space it left, or in the
-- nearest unoccupied space.

let AfterFullDuration
    : Type
    = { creatureTypes : List Text, destination : Text }

let banishment =
      { kind = "spell"
      , id = "banishment"
      , name = "Banishment"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Banishment"
          }

      , mechanics =
          { family = "activation"
          , level = 4
          , school = "abjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 30 }
          , components =
              { v = True
              , s = True
              , m = Some "a pentacle"
              }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "banishment_target"
                    , label = "target"
                    , value =
                        { kind = "target"
                        , selection =
                            { mode = "choose_up_to"
                            , count =
                                { kind = "linear"
                                , base = 1
                                , perSlotAboveBase = 1
                                , baseLevel = 4
                                }
                            }
                        }
                    }
                , ability = "cha"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "composite"
                    , effects =
                        [ { kind = "transport_exile"
                            , destination = Some "demiplane"
                            , afterFullDuration = Some
                                { creatureTypes =
                                    [ "aberration"
                                    , "celestial"
                                    , "elemental"
                                    , "fey"
                                    , "fiend"
                                    ]
                                , destination =
                                    "plane_associated_with_creature_type"
                                }
                            , condition = None Text
                            }
                        , { kind = "apply_condition"
                            , destination = None Text
                            , afterFullDuration = None AfterFullDuration
                            , condition = Some "incapacitated"
                            }
                        ]
                    }
                , onSuccess = { kind = "none" }
                }
              ]
          }
      }

in  banishment
