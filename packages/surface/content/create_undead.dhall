-- Create Undead — SRD 5.2.1 Spell, Level 6, Necromancy.
-- §C4b validation ref — reanimated_creature family with night-only
-- gate + per-slot menu (L6: 3 Ghouls; L7: 4 Ghouls; L8: 5 Ghouls or
-- 2 Ghasts/Wights; L9: 6 Ghouls, 3 Ghasts/Wights, or 2 Mummies).

let createUndead =
      { kind = "spell"
      , id = "create_undead"
      , name = "Create Undead"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Create Undead"
          }

      , mechanics =
          { family = "reanimated_creature"
          , level = 6
          , school = "necromancy"
          , castingTime = { kind = "minutes", amount = 1, ritual = False }
          , range = { kind = "point", feet = 10 }
          , components =
              { v = True
              , s = True
              , m = Some "one 150+ GP black onyx stone for each corpse"
              , materialCostGp = Some 150
              }
          , duration = { kind = "instantaneous" }
          , targetKind = "corpse_of_small_or_medium_humanoid"
          , nightOnly = True
          , menu =
              [ { slotLevel = 6
                , options = [ { monsterId = "stat_block_ghoul", count = 3, remains = "corpse" } ]
                }
              , { slotLevel = 7
                , options = [ { monsterId = "stat_block_ghoul", count = 4, remains = "corpse" } ]
                }
              , { slotLevel = 8
                , options =
                    [ { monsterId = "stat_block_ghoul", count = 5, remains = "corpse" }
                    , { monsterId = "stat_block_ghast", count = 2, remains = "corpse" }
                    , { monsterId = "stat_block_wight", count = 2, remains = "corpse" }
                    ]
                }
              , { slotLevel = 9
                , options =
                    [ { monsterId = "stat_block_ghoul", count = 6, remains = "corpse" }
                    , { monsterId = "stat_block_ghast", count = 3, remains = "corpse" }
                    , { monsterId = "stat_block_wight", count = 3, remains = "corpse" }
                    , { monsterId = "stat_block_mummy", count = 2, remains = "corpse" }
                    ]
                }
              ]
          , control =
              { initiative = "own_roll"
              , commandCost = { kind = "bonus_action" }
              , commandRangeFeet = 120
              , defaultBehavior = "dodge_and_avoid"
              }
          , reassertWindow =
              -- SRD spells.md:1540–1542: use the current cast's slot menu.
              -- At level 6 only the count (3) applies: reassertion is over
              -- creatures previously animated by this spell, not only Ghouls.
              -- Higher slots use the named creature/count alternatives.
              { hours = 24
              , maxReassertPerCast = { kind = "creation_menu" }
              }
          }
      }

in  createUndead
