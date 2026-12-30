-- Faithful Hound — SRD 5.2.1 Spell, Level 4, Conjuration (Wizard).
--
-- RAW (Spells/Descriptions-E-L#Faithful Hound):
--   "You conjure a phantom watchdog in an unoccupied space that you can
--    see within range. The hound remains for the duration or until the two
--    of you are more than 300 feet apart from each other."
--   "No one but you can see the hound, and it is intangible and
--    invulnerable. When a Small or larger creature comes within 30 feet of
--    it without first speaking the password that you specify when you cast
--    this spell, the hound starts barking loudly. The hound has Truesight
--    with a range of 30 feet."
--   "At the start of each of your turns, the hound attempts to bite one
--    enemy within 5 feet of it. That enemy must succeed on a Dexterity
--    saving throw or take 4d8 Force damage."
--   "On your later turns, you can take a Magic action to move the hound up
--    to 30 feet."
--
-- Surface lifecycle modeled here:
--   * Spell-created spatial manifestation, not a companion creature: the
--     rules give the hound no size, it is intangible and invulnerable, and
--     only its caster sees it. Its Truesight and its barking are facts of
--     the hound.
--   * Dexterity Saving Throw at the start of each of the caster's turns for
--     one enemy within 5 feet of the hound; nothing on a success.
--   * Magic Action on later turns: move the hound up to 30 feet.
--   * The spell ends early once the caster and the hound are more than 300
--     feet apart.
--   * No Concentration and no higher-level slot benefit.

let HoundManifestation =
      { kind = "hole"
      , holeId = "faithful_hound_watchdog"
      , label = "Phantom watchdog"
      , value =
          { kind = "spell_spatial_manifestation"
          , manifestation =
              { appearance = "phantom_watchdog"
              , tangibility = "intangible"
              , durability = "invulnerable"
              , visibleTo = "caster_only"
              , truesightFeet = 30
              , alarm =
                  { kind = "barks_loudly"
                  , creatureWithinFeet = 30
                  , minimumCreatureSize = "small"
                  , unless = "creature_first_speaks_password"
                  , passwordSpecifiedBy = "caster_when_casting"
                  }
              }
          , placement =
              { kind = "visible_unoccupied_space_within_range"
              , chooser = "caster"
              }
          }
      }

let ActionCost : Type = { kind : Text, action : Text }

let Trigger : Type =
      { kind : Text
      , cost : Optional ActionCost
      , laterTurnsOnly : Optional Bool
      }

let Damage : Type =
      { kind : Text
      , damageType : Text
      , amount : { kind : Text, expr : { dice : Natural, dieSize : Natural } }
      }

let Target : Type =
      { kind : Text
      , distanceFeet : Natural
      , creatureDispositionFilter : Text
      }

let Effect : Type =
      { kind : Text
      , ability : Optional Text
      , dc : Optional { kind : Text }
      , onFail : Optional Damage
      , onSuccess : Optional { kind : Text }
      , target : Optional Target
      , maxMoveFeet : Optional Natural
      }

let bite : Effect =
      { kind = "save_gate"
      , ability = Some "dex"
      , dc = Some { kind = "caster_spell_save_dc" }
      , onFail = Some
          { kind = "damage"
          , damageType = "force"
          , amount = { kind = "fixed", expr = { dice = 4, dieSize = 8 } }
          }
      , onSuccess = Some { kind = "none" }
      , target = Some
          { kind = "one_creature_near_spatial_manifestation"
          , distanceFeet = 5
          , creatureDispositionFilter = "hostile_to_source"
          }
      , maxMoveFeet = None Natural
      }

let move : Effect =
      { kind = "reposition_attachment"
      , ability = None Text
      , dc = None { kind : Text }
      , onFail = None Damage
      , onSuccess = None { kind : Text }
      , target = None Target
      , maxMoveFeet = Some 30
      }

let startOfCasterTurn : Trigger =
      { kind = "on_caster_turn_start"
      , cost = None ActionCost
      , laterTurnsOnly = None Bool
      }

let magicActionOnLaterTurns : Trigger =
      { kind = "on_caster_spends_action"
      , cost = Some { kind = "standard_action", action = "magic" }
      , laterTurnsOnly = Some True
      }

let faithfulHound =
      { kind = "spell"
      , id = "faithful_hound"
      , name = "Faithful Hound"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Faithful Hound"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 4
          , school = "conjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 30 }
          , components = { v = True, s = True, m = "a silver whistle" }
          , duration =
              { kind = "timed"
              , value = { unit = "hour", amount = 8 }
              , earlyEnd =
                  [ { kind = "caster_separated_from_spatial_manifestation"
                    , beyondFeet = 300
                    }
                  ]
              }
          , attachment = HoundManifestation
          , operations =
              [ { trigger = startOfCasterTurn, effect = bite }
              , { trigger = magicActionOnLaterTurns, effect = move }
              ]
          }
      }

in  faithfulHound
