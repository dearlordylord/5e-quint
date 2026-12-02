-- Locate Creature - SRD 5.2.1 Spell, level 4, Divination.
--
-- The Spell Definition publishes the search criteria and the information the
-- caster receives. Familiarity, creature identity and form, lead obstructions,
-- distance, and direction are table facts.

{ kind = "spell"
, id = "locate_creature"
, name = "Locate Creature"
, provenance =
    { kind = "srd-5.2.1"
    , section = "spells.md#Locate Creature"
    }
, mechanics =
    { family = "activation"
    , level = 4
    , school = "divination"
    , castingTime = { kind = "action" }
    , range = { kind = "self" }
    , components = { v = True, s = True, m = Some "fur from a bloodhound" }
    , duration =
        { kind = "concentration"
        , upTo = { unit = "hour", amount = 1 }
        }
    , phases =
        [ { kind = "direct"
          , attachment = { kind = "self" }
          , effects =
              [ { kind = "creature_location_sense"
                , searchModes =
                    { specificKnownCreature = "familiar_named_or_described_creature"
                    , nearestCreatureKind =
                        { seenUpCloseWithinFeet = 30
                        , frequency = "at_least_once"
                        }
                    }
                , maxDistanceFeet = 1000
                , result =
                    { location = "direction"
                    , movement = "direction_when_moving"
                    }
                , blockedBy = "any_thickness_of_lead_direct_path"
                , excludes = "named_or_described_creature_in_different_form"
                }
              ]
          }
        ]
    }
}
