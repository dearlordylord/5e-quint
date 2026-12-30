-- Create Food and Water — SRD 5.2.1 Level-3 Conjuration spell.
--
-- RAW (Spells/Descriptions-A-D#Create Food and Water):
--   "You create 45 pounds of food and 30 gallons of fresh water on the
--    ground or in containers within range—both useful in fending off the
--    hazards of malnutrition and dehydration. The food is bland but
--    nourishing and looks like a food of your choice, and the water is
--    clean. The food spoils after 24 hours if uneaten."
--
-- Family: activation, direct phase — instantaneous unconditional
-- creation, no resolution gate (no attack roll, no saving throw).
--
-- SRD spells.md:1508 specifies mass and volume, not object sizes.
-- The current create_object shape requires a size and cannot express
-- 45 pounds of food, 30 gallons of fresh water, or food spoiling after
-- 24 hours if uneaten. Those effects are omitted, not approximated by
-- Medium/Large objects or an unspecified consumable timer.
--
-- ATTACHMENT NOTE: The spell places items "on the ground or in
-- containers within range." There is no "point within range" attachment
-- variant for object placement. The required self attachment below is a
-- placeholder for the empty phase, not a claim that provisions target the
-- caster. Ground/container placement within 30 feet is not represented.

let createFoodAndWater =
      { kind = "spell"
      , id = "create_food_and_water"
      , name = "Create Food and Water"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Create Food and Water"
          }

      , mechanics =
          { family = "activation"
          , level = 3
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 30 }
          , components = { v = True, s = True, m = False }
          , duration = { kind = "instantaneous" }
          , phases =
              [ { kind = "direct"
                , attachment = { kind = "self" }
                , effects = [ { kind = "none" } ]
                }
              ]
          }
      }

in  createFoodAndWater
