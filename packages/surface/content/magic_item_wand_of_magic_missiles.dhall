-- Wand of Magic Missiles — SRD 5.2.1 magic item (uncommon).
--
-- RAW (magic-items.md):
--   "This wand has 7 charges. While holding it, you can expend no more than
--    3 charges to cast Magic Missile from it. For 1 charge, you cast the
--    level 1 version of the spell. You can increase the spell's level by 1
--    for each additional charge you expend."
--   "Regaining Charges. The wand regains 1d6 + 1 expended charges daily at
--    dawn. If you expend the wand's last charge, roll 1d20. On a 1, the wand
--    crumbles into ashes and is destroyed."
--
-- magic-items.md "Spells Cast from Items": the spell keeps its own casting
-- time, range and duration, and uses no spell slot and no components.

let wand =
      { kind = "magic_item"
      , id = "magic_item_wand_of_magic_missiles"
      , name = "Wand of Magic Missiles"
      , rarity = "uncommon"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Wand of Magic Missiles"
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
              [ { spellId = "magic_missile"
                , condition = { kind = "holding_item" }
                , castLevels = { minimum = 1, maximum = 3 }
                , chargeCost = { atMinimumLevel = 1, perHigherLevel = 1 }
                }
              ]
          }
      , destruction =
          { kind = "last_charge_roll", die = 20, destroyOn = 1 }
      }

in  wand
