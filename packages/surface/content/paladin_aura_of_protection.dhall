-- Aura of Protection - SRD 5.2.1 Paladin level 6.
--
-- RAW: "You radiate a protective, unseeable aura in a 10-foot Emanation that
-- originates from you. The aura is inactive while you have the Incapacitated
-- condition. You and your allies in the aura gain a bonus to saving throws
-- equal to your Charisma modifier (minimum bonus of +1). If another Paladin is
-- present, a creature can benefit from only one Aura of Protection at a time;
-- the creature chooses which aura while in them."

{ acquiredAtLevel = 6
, className = "paladin"
, id = "paladin_aura_of_protection"
, kind = "class_feature"
, mechanics =
  { family = "emanation_aura"
  , radiusFeet = 10
  , members = "self_and_allies"
  , inactiveWhileOriginHas = "incapacitated"
  , overlap = "one_aura_of_this_feature"
  , memberGrants =
    [ { kind = "saving_throw_bonus"
      , amount = { kind = "origin_ability_modifier", ability = "cha", minimum = 1 }
      }
    ]
  }
, name = "Aura of Protection"
, provenance = { kind = "srd-5.2.1", section = "classes.md:5696-5702" }
}
