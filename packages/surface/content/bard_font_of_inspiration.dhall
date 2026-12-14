{ kind = "class_feature"
, id = "bard_font_of_inspiration"
, name = "Font of Inspiration"
, className = "bard"
, acquiredAtLevel = 5
, provenance = { kind = "srd-5.2.1", section = "classes.md:908-912" }
, mechanics = { family = "use_count_resource_recovery"
          , resourceUnitId = "bard_bardic_inspiration"
          , restRecovery = { resetCadence = { kind = "short_or_long_rest" }, amount = "all_expended" }
          , exchanges =
            [ { actionCost = "none"
              , spend = { kind = "spell_slot" }
              , gain = { kind = "one_expended_class_feature_use", resourceUnitId = "bard_bardic_inspiration" }
              }
            ]
          }
}
