-- Necklace of Fireballs — SRD 5.2.1 magic item (rare).
--
-- RAW (magic-items.md):
--   "This necklace has 1d6 + 3 beads hanging from it. You can take a
--    Magic action to detach a bead and throw it up to 60 feet away.
--    When it reaches the end of its trajectory, the bead detonates as
--    a level 3 Fireball (save DC 15)."
--   "You can hurl multiple beads, or even the whole necklace, at one
--    time. When you do so, increase the damage of the Fireball by 1d6
--    for each bead after the first (maximum 12d6)."
--
-- Fireball's own record gives the Sphere, the save, the damage and the
-- objects it ignites, so the necklace can't drift from the spell. Nothing
-- restores a thrown bead, and nothing says that an empty necklace is
-- destroyed.

let necklace =
      { kind = "magic_item"
      , id = "magic_item_necklace_of_fireballs"
      , name = "Necklace of Fireballs"
      , rarity = "rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Necklace of Fireballs"
          }

      , mechanics =
          { family = "thrown_spell_detonation"
          , pool =
              { kind = "charge_pool"
              , poolId = "beads"
              , cap = { kind = "fixed", uses = 9 }
              , initialCount =
                  { kind = "fixed"
                  , expr = { dice = 1, dieSize = 6, flat = 3 }
                  }
              }
          , activationCost = { kind = "standard_action", action = "magic" }
          , condition = { kind = "wearing_item" }
          , throwRangeFeet = 60
          , detonation =
              { spellId = "fireball"
              , castLevel = 3
              , saveDc = { kind = "fixed", dc = 15 }
              }
          , furtherCharges = { diceEach = 1, maximumDice = 12 }
          }
      , destruction = { kind = "none" }
      }

in  necklace
