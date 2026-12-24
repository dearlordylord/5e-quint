-- Wand of Lightning Bolts — SRD 5.2.1 magic item (rare, attunement by a spellcaster).
--
-- RAW (magic-items.md):
--   "This wand has 7 charges. While holding it, you can expend no more than
--    3 charges to cast Lightning Bolt (save DC 15) from it. For 1 charge, you
--    cast the level 3 version of the spell. You can increase the spell's
--    level by 1 for each additional charge you expend."
--   "Regaining Charges. The wand regains 1d6 + 1 expended charges daily at
--    dawn. If you expend the wand's last charge, roll 1d20. On a 1, the wand
--    crumbles into ashes and is destroyed."
--
-- magic-items.md "Spells Cast from Items": the spell keeps its own casting
-- time, range and duration, and uses no spell slot and no components.

let wand =
      { kind = "magic_item"
      , id = "magic_item_wand_of_lightning_bolts"
      , name = "Wand of Lightning Bolts"
      , rarity = "rare"
      , requiresAttunement = True
      , attunementRestriction = { kind = "spellcaster" }
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Wand of Lightning Bolts"
          }

      , mechanics =
          { family = "spellcasting_charge_pool"
          , pool =
              { kind = "charge_pool"
              , poolId = "charges"
              , cap = { kind = "fixed", uses = 7 }
              , recharge =
                  { kind = "dawn"
                  , regain =
                      { kind = "fixed"
                      , expr = { dice = 1, dieSize = 6, flat = 1 }
                      }
                  }
              }
          , castings =
              [ { spellId = "lightning_bolt"
                , condition = { kind = "holding_item" }
                , castLevels = { minimum = 3, maximum = 5 }
                , chargeCost = { atMinimumLevel = 1, perHigherLevel = 1 }
                , saveDc = { kind = "fixed", dc = 15 }
                }
              ]
          }
      , destruction =
          { kind = "last_charge_roll", die = 20, destroyOn = 1 }
      }

in  wand
