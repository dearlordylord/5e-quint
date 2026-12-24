-- Find Steed — SRD 5.2.1 Spell, Level 2, Conjuration.
-- Family: spawned_creature (§C4a validation ref — fully inline,
-- level-parameterized, type-mode, with a caster-heal-link trait).
--
-- The Otherworldly Steed stat block ships inline with the spell; AC,
-- HP, and Slam damage all scale with the spell's level. Creature type
-- is a cast-time choice (Celestial/Fey/Fiend) that also selects the
-- Slam damage type (Radiant/Psychic/Necrotic respectively), so each
-- mode option supplies the actions.
--
-- PARTIAL — left out, because no field can state them truly:
-- * The steed also disappears if you die. `caster0Hp` would end it
--   when you merely drop to 0 Hit Points.
-- * Only while you have the Incapacitated condition does it take its
--   turn immediately after yours and act independently. `turnOrder`
--   and `defaultBehavior` have no condition.
-- * It is a controlled mount while you ride it.
-- * Fell Glare, Fey Step and Healing Touch, the Bonus Action of each
--   creature type, with their recharge after a Long Rest.

let slamDealing =
      \(damageType : Text) ->
        { attacks =
            [ { name = "Otherworldly Slam"
              , attackAbility = "spellcasting"
              , attackType = "melee"
              , attackBonus =
                  { kind = "caster_derived", source = "spell_attack_mod" }
              , reachFeet = 5
              , onHit =
                  [ { kind = "damage"
                    , damageType
                    , amount =
                        -- 1d8 plus the spell's level
                        { kind = "linear_per_level"
                        , axis = "slot"
                        , base = { dice = 1, dieSize = 8, flat = 2 }
                        , perLevel = { flat = 1 }
                        , startingAtLevel = 2
                        }
                    }
                  ]
              }
            ]
        }

let findSteed =
      { kind = "spell"
      , id = "find_steed"
      , name = "Find Steed"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Find Steed; spells.md:2320-2390"
          }

      , mechanics =
          { family = "spawned_creature"
          , level = 2
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 30 }
          , components = { v = True, s = True, m = False }
          , duration = { kind = "instantaneous" }
          , creature =
              { kind = "inline"
              , statBlock =
                  { displayName = "Otherworldly Steed"
              , size = "large"
              , creatureType =
                  { kind = "choice"
                  , label = "creature type"
                  , options = [ "celestial", "fey", "fiend" ]
                  }
              , ac =
                  -- 10 + 1 per spell level
                  { kind = "linear_per_level", axis = "slot"
                  , base = 12
                  , perLevel = 1
                  , startingAtLevel = 2
                  }
              , hp =
                  -- 5 + 10 per spell level
                  { kind = "linear_per_level", axis = "slot"
                  , base = 25
                  , perLevel = 10
                  , startingAtLevel = 2
                  }
              , speeds =
                  [ { kind = "walk"
                    , feet = { kind = "literal", value = 60 }
                    , requiresSlotLevel = None Natural
                    }
                  , { kind = "fly"
                    , feet = { kind = "literal", value = 60 }
                    , requiresSlotLevel = Some 4
                    }
                  ]
              , abilityScores =
                  { str = 18, dex = 12, con = 14, int = 6, wis = 12, cha = 8 }
              , traits =
                  [ { name = "Life Bond"
                    , description =
                        "When you regain Hit Points from a level 1+ spell, the steed regains the same number of Hit Points if you're within 5 feet of it."
                    , effect =
                        { kind = "caster_heal_link"
                        , rangeFeet = 5
                        }
                    }
                  ]
                  }
              }
          , mode =
              { label = "creature type"
              , options =
                  [ { id = "celestial"
                    , displayName = "Celestial"
                    , overrides =
                        { creatureType = "celestial", actions = slamDealing "radiant" }
                    }
                  , { id = "fey"
                    , displayName = "Fey"
                    , overrides =
                        { creatureType = "fey", actions = slamDealing "psychic" }
                    }
                  , { id = "fiend"
                    , displayName = "Fiend"
                    , overrides =
                        { creatureType = "fiend", actions = slamDealing "necrotic" }
                    }
                  ]
              }
          , control =
              { initiative = "shared_with_caster"
              , commandCost = { kind = "no_action_required" }
              , telepathy = { rangeFeet = 5280 }
              , oneAtATime = True
              }
          , dismissal =
              { onZeroHp = "disappears"
              , onSpellEnd = "persists"
              , leavesBehind = "equipment"
              }
          }
      }

in  findSteed
