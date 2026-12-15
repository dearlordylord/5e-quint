{ kind = "class_feature"
, id = "bard_font_of_inspiration"
, name = "Font of Inspiration"
, className = "bard"
, acquiredAtLevel = 5
, provenance = { kind = "srd-5.2.1", section = "classes.md:908-912" }
, mechanics = { family = "resource_recovery"
          , recovery =
            { when = { kind = "finish_rest", rest = "short" }
            , optional = False
            , recovers = { kind = "all_expended_uses", resourceUnitId = "bard_bardic_inspiration" }
            }
          , exchanges =
            [ { actionCost = "none"
              , spend = { kind = "spell_slot" }
              , gain = { kind = "one_expended_class_feature_use", resourceUnitId = "bard_bardic_inspiration" }
              }
            ]
          }
}
