-- Conjure Minor Elementals — SRD 5.2.1 Spell, Level 4, Conjuration.
-- Family: ongoing_effect (concentration 10 min).
--
-- RAW: "You conjure spirits from the Elemental Planes that flit around
-- you in a 15-foot Emanation for the duration. Until the spell ends,
-- any attack you make deals an extra 2d8 damage when you hit a creature
-- in the Emanation. This damage is Acid, Cold, Fire, or Lightning (your
-- choice when you make the attack)."
-- Upcast: +1d8 per slot above 4 (linear_per_level, axis=slot).
--
-- SURFACE WIDENING.
--   An Attack Outcome Trigger (attack_hit on a creature) with an `area`
--   attachment: the spell's own subject, a creature in the Emanation,
--   comes from the attachment, as Hunter's Mark's marked creature does.
--   The trigger names only what the text says of the attack: any attack
--   you make that hits a creature.
--
-- OMITTED.
--   "the ground in the Emanation is Difficult Terrain for your enemies"
--   Omitted per spike_growth / grease precedent: difficult terrain is
--   treated as DM-agenda spatial geometry. Additionally `area_is_difficult_terrain`
--   carries no dispositionFilter parameter, so "for enemies only" is
--   inexpressible. Both gaps block honest encoding of this clause.
--
-- DAMAGE TYPE CHOICE.
--   The choice is made "when you make the attack" (per-attack, not
--   once at cast time). The surface's CastTimeChoice<DamageType> is
--   structurally correct (closed option set picked from a menu) but
--   semantically labeled as "cast-time" — the per-attack timing is
--   a refinement not captured by the label.

let conjureMinorElementals =
      { kind = "spell"
      , id = "conjure_minor_elementals"
      , name = "Conjure Minor Elementals"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "Spells/Descriptions-A-D#Conjure Minor Elementals"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 4
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "self" }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 10 }
              }
          , attachment =
              { kind = "area"
              , shape = { kind = "emanation", radiusFeet = 15 }
              , origin = { kind = "self" }
              }
          , operations =
              [ { trigger =
                    { kind = "attack_outcome"
                    , on = "attack_hit"
                    , filter.anyOf = [ { target = "creature" } ]
                    }
                , effect =
                    { kind = "damage"
                    , damageType =
                        { kind = "hole"
                        , holeId = "conjure_minor_elementals_damage_type"
                        , label = "elemental damage type (chosen per attack)"
                        , value =
                            { kind = "choice"
                            , label = "elemental damage type (chosen per attack)"
                            , options = [ "acid", "cold", "fire", "lightning" ]
                            }
                        }
                    , amount =
                        { kind = "linear_per_level"
                        , axis = "slot"
                        , base = { dice = 2, dieSize = 8 }
                        , perLevel = { dice = 1 }
                        , startingAtLevel = 4
                        }
                    }
                }
              ]
          }
      }

in  conjureMinorElementals
