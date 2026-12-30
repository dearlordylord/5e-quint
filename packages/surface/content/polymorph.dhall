-- Polymorph — SRD 5.2.1 Spell, Level 4, Transmutation.
--
-- RAW (spells.md#Polymorph):
--   "You attempt to transform a creature that you can see within range into a
--    Beast. The target must succeed on a Wisdom saving throw or shape-shift
--    into a Beast form for the duration. That form can be any Beast you choose
--    that has a Challenge Rating equal to or less than the target's (or the
--    target's level if it doesn't have a Challenge Rating). The target's game
--    statistics are replaced by the stat block of the chosen Beast, but the
--    target retains its alignment, personality, creature type, Hit Points, and
--    Hit Point Dice."
--   "The target gains a number of Temporary Hit Points equal to the Hit Points
--    of the Beast form. These Temporary Hit Points vanish if any remain when
--    the spell ends. The spell ends early on the target if it has no Temporary
--    Hit Points left."
--   "The target is limited in the actions it can perform by the anatomy of its
--    new form, and it can't speak or cast spells."
--   "The target's gear melds into the new form. The creature can't use or
--    otherwise benefit from any of that equipment."

let polymorph =
      { kind = "spell"
      , id = "polymorph"
      , name = "Polymorph"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Polymorph"
          }

      , mechanics =
          { family = "activation"
          , level = 4
          , school = "transmutation"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 60 }
          , components = { v = True, s = True, m = Some "a caterpillar cocoon" }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "hour", amount = 1 }
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "polymorph_target"
                    , label = "target"
                    , value =
                        { kind = "target"
                        , selection =
                            { mode = "one"
                            , targetKinds = [ "creature" ]
                            , visibility = "caster_can_see"
                            }
                        }
                    }
                , ability = "wis"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "transform_target"
                    , newForm =
                        { kind = "catalog_ref"
                        , creatureType = "beast"
                        , crBound = { kind = "target_cr_or_level" }
                        }
                    , retainedFields =
                        [ "alignment"
                        , "personality"
                        , "creature_type"
                        , "hit_points"
                        , "hit_point_dice"
                        ]
                    , tempHpFromForm = True
                    , actionRestriction = "no_speech_no_spells"
                    , revertTriggers =
                        [ { kind = "temp_hp_depleted" }
                        , { kind = "spell_ends" }
                        ]
                    }
                , onSuccess = { kind = "none" }
                }
              ]
          }
      }

in  polymorph
