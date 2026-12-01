let savageAttacker =
      { category = "origin"

      , id = "feat_savage_attacker"
      , kind = "feat"
      , mechanics =
        { effect =
          { choose = "either_roll"
          , diceScope = "weapon_damage_dice"
          , kind = "reroll_weapon_damage_dice"
          }
        , family = "on_hit_trigger"
        , optional = True
        , trigger =
          { kind = "attack_outcome"
          , on = "attack_hit"
          , filter.anyOf = [ { attackSource = "weapon" } ]
          }
        , usageLimit.kind = "once_per_turn"
        }
      , name = "Savage Attacker"
      , provenance = { kind = "srd-5.2.1", section = "feats.md:45-49" }
      }

in  savageAttacker
