-- Sorcery Incarnate - SRD 5.2.1 Sorcerer level 7.
--
-- RAW: "If you have no uses of Innate Sorcery left, you can use it if you
-- spend 2 Sorcery Points when you take the Bonus Action to activate it.
-- In addition, while your Innate Sorcery feature is active, you can use up to
-- two of your Metamagic options on each spell you cast."
--
-- An augment of Innate Sorcery: an alternate activation cost paid from Font
-- of Magic's Sorcery Points, and a Metamagic limit of two while active.

let Addition =
      < AlternateCost :
          { kind : Text
          , condition : Text
          , spend : { kind : Text, resourceUnitId : Text, points : Natural }
          }
      | MetamagicLimit : { kind : Text, count : Natural }
      >

in  { kind = "class_feature"
    , id = "sorcerer_sorcery_incarnate"
    , name = "Sorcery Incarnate"
    , className = "sorcerer"
    , acquiredAtLevel = 7
    , provenance =
      { kind = "srd-5.2.1"
      , section =
          "classes.md#Level 7: Sorcery Incarnate; classes.md#Level 2: Font of Magic; classes.md#Level 2: Metamagic"
      }
    , mechanics =
      { family = "feature_augment"
      , featureUnitId = "sorcerer_innate_sorcery"
      , additions =
        [ Addition.AlternateCost
            { kind = "activation_alternate_cost"
            , condition = "no_unexpended_uses"
            , spend =
              { kind = "class_feature_point_pool"
              , resourceUnitId = "sorcerer_font_of_magic"
              , points = 2
              }
            }
        , Addition.MetamagicLimit
            { kind = "metamagic_options_per_spell_while_active", count = 2 }
        ]
      }
    }
