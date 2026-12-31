-- Staff of Fire — SRD 5.2.1 magic item (very rare, attunement by a Druid,
-- Sorcerer, Warlock, or Wizard).
--
-- RAW (magic-items.md):
--   "You have Resistance to Fire damage while you hold this staff."
--   "The staff has 10 charges. While holding the staff, you can cast one of
--    the spells on the following table from it, using your spell save DC. The
--    table indicates how many charges you must expend to cast the spell."
--   "Burning Hands: 1." "Fireball: 3." "Wall of Fire: 4."
--   "Regaining Charges. The staff regains 1d6 + 4 expended charges daily at
--    dawn. If you expend the last charge, roll 1d20. On a 1, the staff crumbles
--    into cinders and is destroyed."
--
-- magic-items.md "Spells Cast from Items": each spell is cast at its lowest
-- level, keeps its own casting time, range and duration, and uses no spell slot
-- and no components.
--
-- Not here: "Unless its description notes otherwise, a staff can be used as a
-- nonmagical Quarterstaff and an Arcane Focus" (magic-items.md "Staffs").

let holding = { kind = "holding_item" }

let staff =
      { kind = "magic_item"
      , id = "magic_item_staff_of_fire"
      , name = "Staff of Fire"
      , rarity = "very_rare"
      , requiresAttunement = True
      , attunementRestriction =
          { kind = "class_list"
          , classes = [ "druid", "sorcerer", "warlock", "wizard" ]
          }
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Staff of Fire"
          }

      , mechanics =
          { family = "spellcasting_charge_pool"
          , passive =
              { condition = holding
              , grants =
                  [ { kind = "grant_resistance", damageType = "fire" } ]
              }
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
              [ { spellId = "burning_hands"
                , condition = holding
                , castLevels = { minimum = 1, maximum = 1 }
                , chargeCost = { atMinimumLevel = 1 }
                }
              , { spellId = "fireball"
                , condition = holding
                , castLevels = { minimum = 3, maximum = 3 }
                , chargeCost = { atMinimumLevel = 3 }
                }
              , { spellId = "wall_of_fire"
                , condition = holding
                , castLevels = { minimum = 4, maximum = 4 }
                , chargeCost = { atMinimumLevel = 4 }
                }
              ]
          }
      , destruction =
          { kind = "last_charge_roll", die = 20, destroyOn = 1 }
      }

in  staff
