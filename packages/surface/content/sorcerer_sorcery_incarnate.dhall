-- Sorcery Incarnate - SRD 5.2.1 Sorcerer level 7.
-- If you have no uses of Innate Sorcery left, you can use it if you spend
-- 2 Sorcery Points when you take the Bonus Action to activate it. The second
-- half (up to two Metamagic options on each spell while Innate Sorcery is
-- active) is not recorded yet.

{ kind = "class_feature"
, id = "sorcerer_sorcery_incarnate"
, name = "Sorcery Incarnate"
, className = "sorcerer"
, acquiredAtLevel = 7
, provenance = { kind = "srd-5.2.1", section = "classes.md#Level 7: Sorcery Incarnate; classes.md#Level 2: Font of Magic" }
, mechanics =
      { family = "activation_alternate_cost"
      , featureUnitId = "sorcerer_innate_sorcery"
      , condition = "no_unexpended_uses"
      , spend =
        { kind = "class_feature_point_pool"
        , resourceUnitId = "sorcerer_font_of_magic"
        , points = 2
        }
      }
}
