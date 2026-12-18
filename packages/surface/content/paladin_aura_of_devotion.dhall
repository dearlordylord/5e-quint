-- Aura of Devotion - SRD 5.2.1 Paladin, Oath of Devotion level 7.
--
-- RAW: "You and your allies have Immunity to the Charmed condition while in
-- your Aura of Protection. If a Charmed ally enters the aura, that condition
-- has no effect on that ally while there."
--
-- An augment of Aura of Protection: each creature that benefits from the aura
-- has Immunity to Charmed while it does.

{ acquiredAtLevel = 7
, className = "paladin"
, id = "paladin_aura_of_devotion"
, kind = "class_feature"
, mechanics =
  { family = "feature_augment"
  , featureUnitId = "paladin_aura_of_protection"
  , additions =
    [ { kind = "emanation_aura_member_grant"
      , grant = { kind = "condition_immunity", conditions = [ "charmed" ] }
      }
    ]
  }
, name = "Aura of Devotion"
, provenance = { kind = "srd-5.2.1", section = "classes.md:6051-6053" }
}
