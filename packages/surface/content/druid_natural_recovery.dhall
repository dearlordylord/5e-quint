{ kind = "class_feature"
, id = "druid_natural_recovery"
, name = "Natural Recovery"
, className = "druid"
, acquiredAtLevel = 6
, provenance =
    { kind = "srd-5.2.1", section = "classes.md#Level 6: Natural Recovery; classes.md:4410-4412" }
, mechanics =
    { family = "circle_spell_recovery"
    , recoveryTrigger = "short_rest"
    , resetCadence = { kind = "long_rest" }
    , recoveredSlotLevelCap =
        { kind = "half_class_level_rounded_up", maximumSlotLevelExclusive = 6 }
    , preparedSpellFreeCast =
        { sourceUnitId = "druid_circle_of_the_land_spells"
        , minimumSpellLevel = 1
        , resource = { kind = "use_count", cap = { kind = "fixed", uses = 1 } }
        , resetCadence = { kind = "long_rest" }
        }
    }
}
