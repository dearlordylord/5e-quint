{ kind = "class_feature"
, id = "ranger_superior_hunters_prey"
, name = "Superior Hunter's Prey"
, className = "ranger"
, acquiredAtLevel = 11
, provenance = { kind = "srd-5.2.1", section = "classes.md:6833-6835" }
, mechanics =
    { family = "marked_damage_secondary_target"
    , spellId = "hunters_mark"
    , optional = True
    , trigger.kind = "deal_damage_to_creature_marked_by_your_spell"
    , usageLimit.kind = "once_per_turn"
    , target =
        { kind = "different_creature_you_can_see"
        , withinFeetOfOriginalTarget = 30
        }
    , damage.kind = "marked_spell_extra_damage"
    }
}
