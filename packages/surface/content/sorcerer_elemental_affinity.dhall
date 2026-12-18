-- Elemental Affinity — SRD 5.2.1 Sorcerer (Draconic Sorcery) level 6.
--
-- RAW (classes.md, Level 6: Elemental Affinity):
--   "Choose one of those types: Acid, Cold, Fire, Lightning, or Poison.
--    You have Resistance to that damage type, and when you cast a spell
--    that deals damage of that type, you can add your Charisma modifier to
--    one damage roll of that spell."
--
-- The damage type is chosen when the feature is gained. Each option is the
-- resistance and the spell damage roll modifier for one type.

let Part =
      < Passive : { family : Text, grants : List { kind : Text, damageType : Text } }
      | SpellDamageRollAbilityModifier :
          { family : Text
          , spellFilter : { kind : Text, damageType : Text }
          , ability : Text
          , damageRollCount : Natural
          }
      >

let option =
      \(id : Text) ->
      \(displayName : Text) ->
        { id
        , displayName
        , mechanics =
          { family = "composite"
          , parts =
            [ Part.Passive
                { family = "passive"
                , grants = [ { kind = "grant_resistance", damageType = id } ]
                }
            , Part.SpellDamageRollAbilityModifier
                { family = "spell_damage_roll_ability_modifier"
                , spellFilter = { kind = "deals_damage_type", damageType = id }
                , ability = "cha"
                , damageRollCount = 1
                }
            ]
          }
        }

in  { kind = "class_feature"
    , id = "sorcerer_elemental_affinity"
    , name = "Elemental Affinity"
    , className = "sorcerer"
    , acquiredAtLevel = 6
    , provenance =
      { kind = "srd-5.2.1", section = "classes.md#Level 6: Elemental Affinity" }
    , mechanics =
      { family = "class_feature_acquisition_choice"
      , choiceKey = "elemental_affinity"
      , timing = "class_feature_acquisition"
      , options =
        [ option "acid" "Acid"
        , option "cold" "Cold"
        , option "fire" "Fire"
        , option "lightning" "Lightning"
        , option "poison" "Poison"
        ]
      }
    }
