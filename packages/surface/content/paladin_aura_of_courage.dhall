-- Aura of Courage - SRD 5.2.1 Paladin level 10.
--
-- RAW: "You and your allies have Immunity to the Frightened condition while
-- in your Aura of Protection. If a Frightened ally enters the aura, that
-- condition has no effect on that ally while there."
--
-- An augment of Aura of Protection: each creature that benefits from the aura
-- has Immunity to Frightened while it does.

{ acquiredAtLevel = 10
, className = "paladin"
, id = "paladin_aura_of_courage"
, kind = "class_feature"
, mechanics =
  { family = "feature_augment"
  , featureUnitId = "paladin_aura_of_protection"
  , additions =
    [ { kind = "emanation_aura_member_grant"
      , grant = { kind = "condition_immunity", conditions = [ "frightened" ] }
      }
    ]
  }
, name = "Aura of Courage"
, provenance = { kind = "srd-5.2.1", section = "classes.md:5708-5710" }
}
