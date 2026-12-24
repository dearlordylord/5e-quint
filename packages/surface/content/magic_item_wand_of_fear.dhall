-- Wand of Fear — SRD 5.2.1 magic item (rare, attunement).
--
-- RAW (magic-items.md):
--   "This wand has 7 charges."
--   "Spells. While holding the wand, you can cast one of the spells (save
--    DC 15) on the following table from it."
--   "Command (flee or grovel only): 1." "Fear (60-foot Cone): 3."
--   "Regaining Charges. The wand regains 1d6 + 1 expended charges daily at
--    dawn. If you expend the wand's last charge, roll 1d20. On a 1, the wand
--    crumbles into ashes and is destroyed."
--
-- magic-items.md "Spells Cast from Items": each spell is cast at its lowest
-- level, keeps its own casting time, range and duration, and uses no spell slot
-- and no components.

let Cone = { kind : Text, lengthFeet : Natural }

let holding = { kind = "holding_item" }

let saveDc = { kind = "fixed", dc = 15 }

let wand =
      { kind = "magic_item"
      , id = "magic_item_wand_of_fear"
      , name = "Wand of Fear"
      , rarity = "rare"
      , requiresAttunement = True
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Wand of Fear"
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
              [ { spellId = "command"
                , condition = holding
                , castLevels = { minimum = 1, maximum = 1 }
                , chargeCost = { atMinimumLevel = 1 }
                , saveDc
                , allowedOptions = Some [ "flee", "grovel" ]
                , areaOverride = None Cone
                }
              , { spellId = "fear"
                , condition = holding
                , castLevels = { minimum = 3, maximum = 3 }
                , chargeCost = { atMinimumLevel = 3 }
                , saveDc
                , allowedOptions = None (List Text)
                , areaOverride = Some { kind = "cone", lengthFeet = 60 }
                }
              ]
          }
      , destruction =
          { kind = "last_charge_roll", die = 20, destroyOn = 1 }
      }

in  wand
