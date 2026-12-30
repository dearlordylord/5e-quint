-- Major Image — SRD 5.2.1, Level 3 Illusion.
--
-- RAW (.references/srd-5.2.1/spells.md, "Major Image"):
--   "Duration: Concentration, up to 10 minutes"
--   "You create the image of an object, a creature, or some other visible
--    phenomenon that is no larger than a 20-foot Cube. The image appears at a
--    spot that you can see within range and lasts for the duration. It seems
--    real, including sounds, smells, and temperature appropriate to the thing
--    depicted, but it can't deal damage or cause conditions."
--   "If you are within range of the illusion, you can take a Magic action to
--    cause the image to move to any other spot within range."
--   "Physical interaction with the image reveals it to be an illusion, for
--    things can pass through it. A creature that takes a Study action to
--    examine the image can determine that it is an illusion with a successful
--    Intelligence (Investigation) check against your spell save DC. If a
--    creature discerns the illusion for what it is, the creature can see
--    through the image, and its other sensory qualities become faint to the
--    creature."
--   "Using a Higher-Level Spell Slot. The spell lasts until dispelled, without
--    requiring Concentration, if cast with a level 4+ spell slot."
--
-- What the image depicts, how it changes as it moves and the sounds it makes
-- are the table's: the record keeps only the prose above.

let Cost : Type = { kind : Text, action : Text }

let Trigger : Type = { kind : Text, cost : Optional Cost }

let trigger = \(kind : Text) -> { kind, cost = None Cost } : Trigger

let Destination : Type = { kind : Text, chooser : Text }

let Effect : Type =
      { kind : Text
      , maxSize : Optional Text
      , channels : Optional (List Text)
      , destination : Optional Destination
      , ability : Optional Text
      , skill : Optional Text
      , dc : Optional { kind : Text }
      , onPass : Optional { kind : Text }
      }

let effect =
      \(kind : Text) ->
          { kind
          , maxSize = None Text
          , channels = None (List Text)
          , destination = None Destination
          , ability = None Text
          , skill = None Text
          , dc = None { kind : Text }
          , onPass = None { kind : Text }
          }
        : Effect

let Operation : Type =
      { trigger : Trigger, predicate : Optional { kind : Text }, effect : Effect }

let operation =
      \(trigger : Trigger) ->
      \(effect : Effect) ->
        { trigger, predicate = None { kind : Text }, effect } : Operation

let TimeSpan : Type = { unit : Text, amount : Natural }

let Duration : Type =
      { kind : Text, upTo : Optional TimeSpan, endsOn : Optional (List Text) }

let discerns = "creature_discerns_illusion"

let majorImage =
      { kind = "spell"
      , id = "major_image"
      , name = "Major Image"
      , provenance = { kind = "srd-5.2.1", section = "spells.md#Major Image" }
      , mechanics =
          { family = "ongoing_effect"
          , level = 3
          , school = "illusion"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 120 }
          , components = { v = True, s = True, m = Some "a bit of fleece" }
          , duration =
              { kind = "slot_tiered"
              , base =
                    { kind = "concentration"
                    , upTo = Some { unit = "minute", amount = 10 }
                    , endsOn = None (List Text)
                    }
                  : Duration
              , tiers =
                  [ { atSlot = 4
                    , duration =
                          { kind = "permanent"
                          , upTo = None TimeSpan
                          , endsOn = Some [ "dispel" ]
                          }
                        : Duration
                    }
                  ]
              }
          , attachment =
              { kind = "hole"
              , holeId = "major_image_spot"
              , label = "spot the caster can see within range"
              , value =
                  { kind = "area"
                  , shape = { kind = "cube", sideFeet = 20 }
                  , origin = { kind = "visible_point_within_range" }
                  }
              }
          , operations =
              [ operation
                  (trigger "passive")
                  (     effect "create_illusion"
                    //  { maxSize = Some "gargantuan"
                        , channels = Some
                            [ "visual", "sound", "smell", "temperature" ]
                        }
                  )
              ,     operation
                      { kind = "on_caster_spends_action"
                      , cost = Some
                          { kind = "standard_action", action = "magic" }
                      }
                      (     effect "reposition_attachment"
                        //  { destination = Some
                                { kind = "spot_within_spell_range"
                                , chooser = "caster"
                                }
                            }
                      )
                //  { predicate = Some
                        { kind = "table_witnessed_attachment_within_spell_range"
                        }
                    }
              , operation
                  (trigger "on_creature_studies")
                  (     effect "ability_check_gate"
                    //  { ability = Some "int"
                        , skill = Some "investigation"
                        , dc = Some { kind = "caster_spell_save_dc" }
                        , onPass = Some { kind = discerns }
                        }
                  )
              , operation
                  (trigger "on_physical_interaction")
                  (effect discerns)
              ]
          }
      }

in  majorImage
