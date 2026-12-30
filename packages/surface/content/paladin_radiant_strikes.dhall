-- Radiant Strikes — SRD 5.2.1 Paladin level 11.
--
-- RAW (Classes / Paladin / Level 11: Radiant Strikes):
--   "When you hit a target with an attack roll using a Melee weapon or an
--   Unarmed Strike, the target takes an extra 1d8 Radiant damage."
--
-- The damage is not optional and has no use limit, so every such hit deals
-- it. "Melee weapon" is the weapon's category (A8), so a thrown Melee weapon
-- counts. The text says "target", so an object counts.

let radiantStrikes =
      { id = "paladin_radiant_strikes"
      , kind = "class_feature"
      , name = "Radiant Strikes"
      , className = "paladin"
      , acquiredAtLevel = 11
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md:5712-5714" }
      , mechanics =
          { family = "on_hit_trigger"
          , trigger =
              { kind = "attack_outcome"
              , on = "attack_hit"
              , filter.anyOf =
                [ { attackSource = "weapon", weaponUsage = Some "melee" }
                , { attackSource = "unarmed_strike"
                  , weaponUsage = None Text
                  }
                ]
              }
          , hitLimit = "every_hit"
          , optional = False
          , effect =
              { kind = "add_attack_damage_dice"
              , damageType = { kind = "fixed", damageType = "radiant" }
              , dice =
                  { kind = "class_level_table"
                  , dieSize = 8
                  , dice = [ { atLevel = 11, count = 1 } ]
                  }
              }
          }
      }

in  radiantStrikes
