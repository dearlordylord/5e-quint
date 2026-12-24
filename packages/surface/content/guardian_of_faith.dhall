-- Guardian of Faith — SRD 5.2.1 Spell, Level 4, Conjuration.
--
-- RAW (Spells/Descriptions-E-L#Guardian of Faith):
--   "A Large spectral guardian appears and hovers for the duration in an
--    unoccupied space that you can see within range. The guardian
--    occupies that space and is invulnerable, and it appears in a form
--    appropriate for your deity or pantheon."
--   "Any enemy that moves to a space within 10 feet of the guardian for
--    the first time on a turn or starts its turn there makes a Dexterity
--    saving throw, taking 20 Radiant damage on a failed save or half as
--    much damage on a successful one. The guardian vanishes when it has
--    dealt a total of 60 damage."
--
-- Surface lifecycle modeled here:
--   * Spell-created spatial manifestation, not a companion creature: a
--     Large hovering guardian that occupies its space and can't be
--     harmed, placed in a visible unoccupied space within range.
--   * Dexterity Saving Throw against fixed Radiant damage, half on a
--     success, for an enemy that enters within 10 feet and for one that
--     starts its turn there. "For the first time on a turn" is read as one
--     save on a turn at most, so the two triggers share a limitGroup.
--   * The spell ends early once it has dealt 60 damage in total.
--   * No Concentration and no higher-level slot benefit.

let Amount : Type = { dice : Natural, dieSize : Natural, flat : Natural }

let radiantDamage =
      { kind = "damage"
      , damageType = "radiant"
      , amount =
          { kind = "fixed"
          , expr = { dice = 0, dieSize = 1, flat = 20 } : Amount
          }
      }

let dexteritySaveDamage =
      { kind = "save_gate"
      , ability = "dex"
      , dc = { kind = "caster_spell_save_dc" }
      , onFail = radiantDamage
      , onSuccess = { kind = "half_damage" }
      }

let GuardianManifestation =
      { kind = "hole"
      , holeId = "guardian_of_faith_guardian"
      , label = "Large spectral guardian"
      , value =
          { kind = "spell_spatial_manifestation"
          , manifestation =
              { creatureSize = "large"
              , appearance = "spectral_guardian"
              , form = "appropriate_for_caster_deity_or_pantheon"
              , occupancy = "occupies_its_space"
              , durability = "invulnerable"
              , motion = "hovers"
              }
          , placement =
              { kind = "visible_unoccupied_space_within_range"
              , chooser = "caster"
              }
          }
      }

let Trigger : Type =
      { kind : Text
      , distanceFeet : Natural
      , creatureDispositionFilter : Text
      }

let enemyEntersWithin10Feet : Trigger =
      { kind = "on_creature_enters_distance_of_spatial_manifestation"
      , distanceFeet = 10
      , creatureDispositionFilter = "hostile_to_source"
      }

let enemyStartsTurnWithin10Feet : Trigger =
      { kind = "on_creature_starts_turn_within_distance_of_spatial_manifestation"
      , distanceFeet = 10
      , creatureDispositionFilter = "hostile_to_source"
      }

let oncePerTurn =
      { kind = "once_per_turn", limitGroup = "guardian_of_faith_save" }

let guardianOfFaith =
      { kind = "spell"
      , id = "guardian_of_faith"
      , name = "Guardian of Faith"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Guardian of Faith"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 4
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 30 }
          , components = { v = True, s = False, m = False }
          , duration =
              { kind = "timed"
              , value = { unit = "hour", amount = 8 }
              , earlyEnd =
                  [ { kind = "spell_has_dealt_total_damage", amount = 60 } ]
              }
          , attachment = GuardianManifestation
          , operations =
              [ { trigger = enemyEntersWithin10Feet
                , effect = dexteritySaveDamage
                , usageLimit = oncePerTurn
                }
              , { trigger = enemyStartsTurnWithin10Feet
                , effect = dexteritySaveDamage
                , usageLimit = oncePerTurn
                }
              ]
          }
      }

in  guardianOfFaith
