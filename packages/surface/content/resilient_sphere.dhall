-- Resilient Sphere — SRD 5.2.1 Spell, level 4, Abjuration.
--
-- RAW (spells.md#Resilient Sphere):
--   "A shimmering sphere encloses a Large or smaller creature or object within
--    range. An unwilling creature must succeed on a Dexterity saving throw or
--    be enclosed for the duration."
--   "Nothing—not physical objects, energy, or other spell effects—can pass
--    through the barrier, in or out, though a creature in the sphere can
--    breathe there. The sphere is immune to all damage, and a creature or
--    object inside can't be damaged by attacks or effects originating from
--    outside, nor can a creature inside the sphere damage anything outside it."
--   "The sphere is weightless and just large enough to contain the creature or
--    object inside. An enclosed creature can take an action to push against the
--    sphere's walls and thus roll the sphere at up to half the creature's
--    Speed. Similarly, the globe can be picked up and moved by other
--    creatures."
--   "A Disintegrate spell targeting the globe destroys it without harming
--    anything inside."

let encloseTarget =
      { kind = "enclose_target"
      , passage = "nothing_in_or_out"
      , damageAcrossBarrier = "none"
      , barrierDamage = "immune_to_all_damage"
      , breathing = "can_breathe_inside"
      , weight = "weightless"
      , rolledByEnclosedCreature =
          { cost = "action", maxDistance = "half_speed" }
      , movableBy = "other_creatures"
      , destroyedBySpellId = "disintegrate"
      }

in  { kind = "spell"
    , id = "resilient_sphere"
    , name = "Resilient Sphere"
    , provenance =
        { kind = "srd-5.2.1", section = "spells.md#Resilient Sphere" }
    , mechanics =
        { family = "activation"
        , level = 4
        , school = "abjuration"
        , castingTime = { kind = "action" }
        , range = { kind = "point", feet = 30 }
        , components = { v = True, s = True, m = Some "a glass sphere" }
        , duration =
            { kind = "concentration", upTo = { unit = "minute", amount = 1 } }
        , phases =
            [ { kind = "save_gate"
              , attachment =
                  { kind = "hole"
                  , holeId = "resilient_sphere_target"
                  , label = "Large or smaller creature or object"
                  , value =
                      { kind = "target"
                      , selection =
                          { mode = "one"
                          , targetKinds = [ "creature", "object" ]
                          , objectFilter.maxSize = "large"
                          , maxCreatureSize = "large"
                          }
                      }
                  }
              , ability = "dex"
              , dc = { kind = "caster_spell_save_dc" }
              , saveAppliesIf = "unwilling_creature_target"
              , onFail = encloseTarget
              , onSuccess = { kind = "none" }
              }
            ]
        }
    }
