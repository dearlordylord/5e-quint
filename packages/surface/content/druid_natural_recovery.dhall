{ kind = "class_feature"
, id = "druid_natural_recovery"
, name = "Natural Recovery"
, className = "druid"
, acquiredAtLevel = 6
, provenance =
    { kind = "srd-5.2.1", section = "classes.md#Level 6: Natural Recovery; classes.md:4410-4412" }
, mechanics =
    { family = "circle_spell_recovery"
    , recovery =
        { when = { kind = "finish_rest", rest = "short" }
        , optional = True
        , recovers =
            { kind = "expended_spell_slots_by_combined_level"
            , combinedLevelCap = { kind = "half_class_level_rounded_up" }
            , maximumSlotLevelExclusive = 6
            }
        , limit = { kind = "once_until_rest_finished", rest = "long" }
        }
    , preparedSpellFreeCast =
        { sourceUnitId = "druid_circle_of_the_land_spells"
        , minimumSpellLevel = 1
        , resource = { kind = "use_count", cap = { kind = "fixed", uses = 1 } }
        , resetCadence = { kind = "long_rest" }
        }
    }
}
