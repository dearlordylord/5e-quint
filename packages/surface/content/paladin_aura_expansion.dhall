-- Aura Expansion - SRD 5.2.1 Paladin level 18.
--
-- RAW: "Your Aura of Protection is now a 30-foot Emanation."
--
-- An augment of Aura of Protection that sets its size.

{ acquiredAtLevel = 18
, className = "paladin"
, id = "paladin_aura_expansion"
, kind = "class_feature"
, mechanics =
  { family = "feature_augment"
  , featureUnitId = "paladin_aura_of_protection"
  , additions = [ { kind = "emanation_aura_radius", radiusFeet = 30 } ]
  }
, name = "Aura Expansion"
, provenance = { kind = "srd-5.2.1", section = "classes.md:5720-5722" }
}
