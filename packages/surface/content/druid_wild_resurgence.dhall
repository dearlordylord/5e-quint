-- Wild Resurgence - SRD 5.2.1 Druid level 5.
-- Once on each of your turns, if you have no Wild Shape uses left, expend a
-- Spell Slot (no action) to give yourself one use. Separately, expend one
-- Wild Shape use (no action) to give yourself a level 1 Spell Slot; not again
-- until you finish a Long Rest. The given slot is a created slot on top of
-- the ordinary maximum and vanishes on a Long Rest (ASSUMPTIONS.md).

let Spend = { kind : Text, resourceUnitId : Optional Text }

let Gain =
      { kind : Text
      , resourceUnitId : Optional Text
      , condition : Optional Text
      , spellLevel : Optional Natural
      , createdSlotExpiry : Optional { kind : Text }
      }

let Limit = { kind : Text, rest : Optional Text }

let Exchange = { actionCost : Text, spend : Spend, gain : Gain, limit : Limit }

in  { kind = "class_feature"
    , id = "druid_wild_resurgence"
    , name = "Wild Resurgence"
    , className = "druid"
    , acquiredAtLevel = 5
    , provenance = { kind = "srd-5.2.1", section = "classes.md:3600-3604" }
    , mechanics =
      { family = "resource_exchanges"
      , exchanges =
        [ { actionCost = "none"
          , spend = { kind = "spell_slot", resourceUnitId = None Text }
          , gain =
            { kind = "one_expended_class_feature_use"
            , resourceUnitId = Some "druid_wild_shape"
            , condition = Some "no_unexpended_uses"
            , spellLevel = None Natural
            , createdSlotExpiry = None { kind : Text }
            }
          , limit = { kind = "once_per_own_turn", rest = None Text }
          }
        , { actionCost = "none"
          , spend =
            { kind = "one_class_feature_use"
            , resourceUnitId = Some "druid_wild_shape"
            }
          , gain =
            { kind = "created_spell_slot"
            , resourceUnitId = None Text
            , condition = None Text
            , spellLevel = Some 1
            , createdSlotExpiry = Some { kind = "long_rest" }
            }
          , limit = { kind = "once_until_rest_finished", rest = Some "long" }
          }
        ]
        : List Exchange
      }
    }
