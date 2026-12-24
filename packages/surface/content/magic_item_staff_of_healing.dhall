-- Staff of Healing — SRD 5.2.1 magic item (rare, attunement by a Bard, Cleric,
-- or Druid).
--
-- RAW (magic-items.md):
--   "This staff has 10 charges. While holding the staff, you can cast one of
--    the spells on the following table from it, using your spellcasting ability
--    modifier. The table indicates how many charges you must expend to cast the
--    spell."
--   "Cure Wounds: 1 charge per spell level (maximum 4 for a level 4 spell)."
--   "Lesser Restoration: 2." "Mass Cure Wounds: 5."
--   "Regaining Charges. The staff regains 1d6 + 4 expended charges daily at
--    dawn. If you expend the last charge, roll 1d20. On a 1, the staff vanishes
--    in a flash of light, lost forever."
--
-- magic-items.md "Spells Cast from Items": each spell keeps its own casting
-- time, range and duration, and uses no spell slot and no components.
--
-- Not here: "Unless its description notes otherwise, a staff can be used as a
-- nonmagical Quarterstaff and an Arcane Focus" (magic-items.md "Staffs").

let ChargeCost = { atMinimumLevel : Natural, perHigherLevel : Optional Natural }

let holding = { kind = "holding_item" }

let staff =
      { kind = "magic_item"
      , id = "magic_item_staff_of_healing"
      , name = "Staff of Healing"
      , rarity = "rare"
      , requiresAttunement = True
      , attunementRestriction =
          { kind = "class_list", classes = [ "bard", "cleric", "druid" ] }
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Staff of Healing"
          }

      , mechanics =
          { family = "spellcasting_charge_pool"
          , pool =
              { kind = "charge_pool"
              , poolId = "charges"
              , cap = { kind = "fixed", uses = 10 }
              , recharge =
                  { kind = "dawn"
                  , regain =
                      { kind = "fixed"
                      , expr = { dice = 1, dieSize = 6, flat = 4 }
                      }
                  }
              }
          , castings =
              [ { spellId = "cure_wounds"
                , condition = holding
                , castLevels = { minimum = 1, maximum = 4 }
                , chargeCost =
                    { atMinimumLevel = 1, perHigherLevel = Some 1 } : ChargeCost
                }
              , { spellId = "lesser_restoration"
                , condition = holding
                , castLevels = { minimum = 2, maximum = 2 }
                , chargeCost =
                    { atMinimumLevel = 2, perHigherLevel = None Natural }
                }
              , { spellId = "mass_cure_wounds"
                , condition = holding
                , castLevels = { minimum = 5, maximum = 5 }
                , chargeCost =
                    { atMinimumLevel = 5, perHigherLevel = None Natural }
                }
              ]
          }
      , destruction =
          { kind = "last_charge_roll", die = 20, destroyOn = 1 }
      }

in  staff
