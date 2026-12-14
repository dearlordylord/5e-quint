-- Font of Magic - SRD 5.2.1 Sorcerer level 2.
--
-- Sorcery Points form a named point pool whose maximum equals Sorcerer
-- level from level 2 onward. Expended points return on a Long Rest.
-- Font of Magic also owns two resource exchanges:
--   * expend one spell slot for points equal to that slot's level
--     with no action required;
--   * spend points as a Bonus Action to create one spell slot from the
--     Creating Spell Slots table; the created slot vanishes on Long Rest.

let CreatedSpellSlotPointCost =
      { spellSlotLevel : Natural
      , pointCost : Natural
      , minimumClassLevel : Natural
      }

let Spend = { kind : Text, resourceUnitId : Optional Text }

let Gain =
      { kind : Text
      , resourceUnitId : Optional Text
      , points : Optional { kind : Text }
      , createdSlotExpiry : Optional { kind : Text }
      , costs : Optional (List CreatedSpellSlotPointCost)
      }

let Exchange = { actionCost : Text, spend : Spend, gain : Gain }

let slotToPoints =
      { actionCost = "none"
      , spend = { kind = "spell_slot", resourceUnitId = None Text }
      , gain =
        { kind = "class_feature_points"
        , resourceUnitId = Some "sorcerer_font_of_magic"
        , points = Some { kind = "equal_to_spent_spell_slot_level" }
        , createdSlotExpiry = None { kind : Text }
        , costs = None (List CreatedSpellSlotPointCost)
        }
      }
      : Exchange

let pointsToSlot =
      { actionCost = "bonus_action"
      , spend =
        { kind = "class_feature_points"
        , resourceUnitId = Some "sorcerer_font_of_magic"
        }
      , gain =
        { kind = "created_spell_slot_by_point_cost"
        , resourceUnitId = None Text
        , points = None { kind : Text }
        , createdSlotExpiry = Some { kind = "long_rest" }
        , costs = Some
          [ { spellSlotLevel = 1, pointCost = 2, minimumClassLevel = 2 }
          , { spellSlotLevel = 2, pointCost = 3, minimumClassLevel = 3 }
          , { spellSlotLevel = 3, pointCost = 5, minimumClassLevel = 5 }
          , { spellSlotLevel = 4, pointCost = 6, minimumClassLevel = 7 }
          , { spellSlotLevel = 5, pointCost = 7, minimumClassLevel = 9 }
          ]
        }
      }
      : Exchange

let fontOfMagic =
      { acquiredAtLevel = 2
      , className = "sorcerer"

      , id = "sorcerer_font_of_magic"
      , kind = "class_feature"
      , mechanics =
          { family = "resource_pool"
          , resource =
              { kind = "point_pool"
              , poolId = "sorcery_points"
              , cap =
                  { kind = "linear_per_level"
                  , axis = "class"
                  , base = 2
                  , perLevel = 1
                  , startingAtLevel = 2
                  }
              }
          , resetCadence = { kind = "long_rest" }
          , exchanges = [ slotToPoints, pointsToSlot ] : List Exchange
          }
      , name = "Font of Magic"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Sorcerer Class Features; classes.md#Level 2: Font of Magic"
          }
      }

in  fontOfMagic
