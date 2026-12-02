{ kind = "class_feature"
, id = "monk_wholeness_of_body"
, name = "Wholeness of Body"
, className = "monk"
, acquiredAtLevel = 6
, provenance = { kind = "srd-5.2.1", section = "classes.md:5274-5278" }
, mechanics =
    { family = "martial_arts_self_healing"
    , activationCost = { kind = "bonus_action" }
    , resource =
        { kind = "use_count"
        , cap = { kind = "ability_modifier", ability = "wis", minimum = 1 }
        }
    , resetCadence = { kind = "long_rest" }
    , healing =
        { kind = "heal_hp"
        , target = "self"
        , amount =
            { kind = "martial_arts_die_plus_ability_modifier"
            , ability = "wis"
            , minimum = 1
            }
        }
    }
}
