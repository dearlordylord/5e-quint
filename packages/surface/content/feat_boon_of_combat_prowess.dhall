let boonOfCombatProwess =
      { abilityScoreIncreaseChoice =
          { abilityScope = { kind = "all_abilities" }
          , maxScore = 30
          , methods = [ { kind = "one_score", increase = 1 } ]
          }
      , category = "epic_boon"

      , id = "feat_boon_of_combat_prowess"
      , kind = "feat"
      , mechanics =
        { effect.kind = "replace_miss_with_hit"
        , family = "triggered_replacement"
        , optional = True
        , resetCadence.kind = "start_of_next_turn"
        , trigger =
          { kind = "attack_outcome"
          , on = "attack_missed"
          , filter.anyOf = [ {=} ]
          }
        }
      , name = "Boon of Combat Prowess"
      , provenance =
          { kind = "srd-5.2.1", section = "feats.md:113-121" }
      }

in  boonOfCombatProwess
