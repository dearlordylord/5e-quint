-- Dimension Door — SRD 5.2.1 Spell, level 4, Conjuration.
--
-- RAW (Spells / Descriptions A-D / Dimension Door):
--   "You teleport to a location within range."
--   "You can also teleport one willing creature. The creature must
--    be within 5 feet of you when you teleport, and it teleports to
--    a space within 5 feet of your destination space."
--   "If you, the other creature, or both would arrive in a space
--    occupied by a creature or completely filled by one or more
--    objects, you and any creature traveling with you each take
--    4d6 Force damage, and the teleportation fails."
--
-- Encodes:
--   • EffectAtom.teleport to a space the caster sees, visualizes or
--     describes, up to 500 ft away, with the willing creature it can
--     bring and the damage of a blocked arrival.
--   • direct phase with self-attachment (no roll, no save).
--
-- Where the destination is, and whether anything is in the way there,
-- is the table's to say.

let dimensionDoor =
      { kind = "spell"
      , id = "dimension_door"
      , name = "Dimension Door"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Dimension Door"
          }

      , mechanics =
          { family = "activation"
          , level = 4
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 500 }
          , components = { v = True, s = False, m = False }
          , duration = { kind = "instantaneous" }
          , phases =
              [ { kind = "direct"
                , attachment = { kind = "self" }
                , effects =
                    [ { kind = "teleport"
                      , maxFeet = 500
                      , destination = "seen_visualized_or_described_space"
                      , companion =
                          { disposition = "willing"
                          , withinFeet = 5
                          , arrivesWithinFeet = 5
                          }
                      , blockedArrivalDamage =
                          { expr = { dice = 4, dieSize = 6 }
                          , damageType = "force"
                          }
                      }
                    ]
                }
              ]
          }
      }

in  dimensionDoor
