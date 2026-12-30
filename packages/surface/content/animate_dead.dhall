-- Animate Dead — SRD 5.2.1 Spell, Level 3, Necromancy.
-- §C4b validation ref — reanimated_creature family.
--
-- The per-slot menu records newly animated Skeletons/Zombies:
-- 1 at slot 3, plus 2 for each slot level above 3.
-- Reasserting control has a separate limit: 4 at slot 3, plus 2
-- for each slot level above 3. The count is one total for the casting:
-- "a Skeleton if you chose bones or a Zombie if you chose a corpse", each
-- from different remains, so one casting can make some of both.
--
-- PARTIAL.
--   • The caller distinguishes animating new creatures from reasserting
--     control. The menu describes animation counts only. The schema's
--     scalar maxReassertPerCast cannot encode the separate slot-scaled
--     control limit; its value below records only the base slot's 4.
--     The higher-slot limit is not implemented by that scalar.
--     reassertWindow records the 24-hour control cycle.

let animateDead =
      { kind = "spell"
      , id = "animate_dead"
      , name = "Animate Dead"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Animate Dead"
          }

      , mechanics =
          { family = "reanimated_creature"
          , level = 3
          , school = "necromancy"
          , castingTime = { kind = "minutes", amount = 1, ritual = False }
          , range = { kind = "point", feet = 10 }
          , components =
              { v = True
              , s = True
              , m = Some "a drop of blood, a piece of flesh, and a pinch of bone dust"
              }
          , duration = { kind = "instantaneous" }
          , targetKind = "corpse_or_bones_of_small_or_medium_humanoid"
          , menu =
              [ { slotLevel = 3
                , options =
                    [ { monsterId = "stat_block_skeleton", count = 1, remains = "bones" }
                    , { monsterId = "stat_block_zombie", count = 1, remains = "corpse" }
                    ]
                }
              , { slotLevel = 4
                , options =
                    [ { monsterId = "stat_block_skeleton", count = 3, remains = "bones" }
                    , { monsterId = "stat_block_zombie", count = 3, remains = "corpse" }
                    ]
                }
              , { slotLevel = 5
                , options =
                    [ { monsterId = "stat_block_skeleton", count = 5, remains = "bones" }
                    , { monsterId = "stat_block_zombie", count = 5, remains = "corpse" }
                    ]
                }
              , { slotLevel = 6
                , options =
                    [ { monsterId = "stat_block_skeleton", count = 7, remains = "bones" }
                    , { monsterId = "stat_block_zombie", count = 7, remains = "corpse" }
                    ]
                }
              , { slotLevel = 7
                , options =
                    [ { monsterId = "stat_block_skeleton", count = 9, remains = "bones" }
                    , { monsterId = "stat_block_zombie", count = 9, remains = "corpse" }
                    ]
                }
              , { slotLevel = 8
                , options =
                    [ { monsterId = "stat_block_skeleton", count = 11, remains = "bones" }
                    , { monsterId = "stat_block_zombie", count = 11, remains = "corpse" }
                    ]
                }
              , { slotLevel = 9
                , options =
                    [ { monsterId = "stat_block_skeleton", count = 13, remains = "bones" }
                    , { monsterId = "stat_block_zombie", count = 13, remains = "corpse" }
                    ]
                }
              ]
          , control =
              { initiative = "own_roll"
              , commandCost = { kind = "bonus_action" }
              , commandRangeFeet = 60
              , defaultBehavior = "dodge_and_avoid"
              }
          , reassertWindow =
              { hours = 24
              -- Base slot 3 only. At slot N >= 3 the SRD control limit
              -- is 4 + 2 * (N - 3), not the animation menu's
              -- 1 + 2 * (N - 3). The scalar schema cannot encode this.
              , maxReassertPerCast = 4
              }
          }
      }

in  animateDead
