let T = ./_stat_block_types.dhall

in  { challengeRating = 30
, id = "stat_block_tarrasque"
, kind = "statBlock"
, name = "Tarrasque"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:16834-16939" }
, statBlock =
  { abilityScores =
    { cha = 11, con = 30, dex = 11, int = 3, str = 30, wis = 11 }
  , ac.value = { kind = "literal", value = 25 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Fixed { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ T.DispatchChoice.Choice { procedureOrdinals = { first = 3, second = 4, rest = [] : List Natural }, count = { kind = "literal", value = +3 } } ] } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Bite", attackAbility = "str", attackBonus = +19, reachFeet = 15, onHit = { first = T.damage { damageType = "piercing", dice = 4, dieSize = 12, flat = Some +10, static = 36 }, rest = [ T.grappleTarget (T.defaultGrappleTarget // { escapeDc = 20, maxCreatureSize = None Text, conditionWhileGrappled = Some "restrained", preventsTeleportation = Some True }) ] } } }
    , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Claw", attackAbility = "str", attackBonus = +19, reachFeet = 15, onHit = { first = T.damage { damageType = "slashing", dice = 4, dieSize = 8, flat = Some +10, static = 28 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 4, procedure = T.meleeAttack { name = "Tail", attackAbility = "str", attackBonus = +19, reachFeet = 30, onHit = { first = T.damage { damageType = "bludgeoning", dice = 3, dieSize = 8, flat = Some +10, static = 23 }, rest = [ T.conditionIfSize { condition = "prone", maxCreatureSize = "huge" } ] } } }
    , T.resourceTextOnly { procedureOrdinal = 5, name = "Thunderous Bellow", description = "Constitution Saving Throw: DC 27, each creature and each object that isn't being worn or carried in a 150-foot Cone. Failure: 78 (12d12) Thunder damage, and the target has the Deafened and Frightened conditions until the end of its next turn. Success: Half damage only.", reason = "unsupported_action_shape", resourceOrdinals = { first = 1, rest = [] : List Natural } }
    ]
  , alignment = "unaligned"
  , bonusActions =
    [ { description =
          "Strength Saving Throw: DC 27, one Large or smaller creature Grappled by the tarrasque (it can have up to six creatures swallowed at a time). Failure: The target is swallowed, and the Grappled condition ends. A swallowed creature has the Blinded and Restrained conditions and can't teleport, it has Total Cover against attacks and other effects outside the tarrasque, and it takes 56 (16d6) Acid damage at the start of each of the tarrasque's turns. If the tarrasque takes 60 damage or more on a single turn from a creature inside it, the tarrasque must succeed on a DC 20 Constitution saving throw at the end of that turn or regurgitate all swallowed creatures, each of which falls in a space within 10 feet of the tarrasque and has the Prone condition. If the tarrasque dies, any swallowed creature no longer has the Restrained condition and can escape from the corpse using 20 feet of movement, exiting Prone."
      , kind = "textOnly"
      , name = "Swallow"
      , procedureOrdinal = 1
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    ]
  , communication.kind = "none"
  , creatureType = "monstrosity"
  , creatureTypeTags = [ "titan" ]
  , hp = { kind = "literal", value = 697 }
  , immunities =
    { conditions =
      [ "charmed", "deafened", "frightened", "paralyzed", "poisoned" ]
    , damageTypes = [ "fire", "poison" ]
    }
  , initiative = { modifier = 18, score = 28 }
  , legendaryActions =
    { entries =
      [ { description =
            "The tarrasque moves up to half its Speed, and it makes one Claw or Tail attack."
        , kind = "textOnly"
        , name = "Onslaught"
        , procedureOrdinal = 1
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      , { description =
            "The tarrasque moves up to its Speed. At the end of this movement, the tarrasque creates an instantaneous shock wave in a 60-foot Emanation originating from itself. Creatures in that area lose Concentration and, if Medium or smaller, have the Prone condition. The tarrasque can't take this action again until the start of its next turn."
        , kind = "textOnly"
        , name = "World-Shaking Movement"
        , procedureOrdinal = 2
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      ]
    , uses = { kind = "fixed", uses = 3 }
    }
  , passivePerception = 19
  , resistances =
    { damageTypes = [ "bludgeoning", "piercing", "slashing" ], kind = "fixed" }
  , resources =
    [ { limit = { kind = "recharge", minimumRoll = 5 }
      , ordinal = 1
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 9 }
    , { ability = "con", modifier = 10 }
    , { ability = "dex", modifier = 9 }
    , { ability = "int", modifier = 5 }
    , { ability = "str", modifier = 10 }
    , { ability = "wis", modifier = 9 }
    ]
  , senses = [ { kind = "blindsight", rangeFeet = 120 } ]
  , size = "gargantuan"
  , skillModifiers = [ { modifier = 9, skill = "perception" } ]
  , speeds =
    [ { feet = { kind = "literal", value = 60 }, kind = "walk" }
    , { feet = { kind = "literal", value = 40 }, kind = "burrow" }
    , { feet = { kind = "literal", value = 60 }, kind = "climb" }
    ]
  , traits =
    [ T.succeedOnFailedSave
          { name = "Legendary Resistance (6/Day)"
          , description =
              "If the tarrasque fails a saving throw, it can choose to succeed instead."
          , uses = T.fixedUses { uses = 6 }
          }
    , T.trait
          { name = "Magic Resistance"
          , description =
              "The tarrasque has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    , T.trait
          { name = "Reflective Carapace"
          , description =
              "If the tarrasque is targeted by a Magic Missile spell or a spell that requires a ranged attack roll, roll 1d6. On a 1–5, the tarrasque is unaffected. On a 6, the tarrasque is unaffected and reflects the spell, turning the caster into the target."
          , effectKind = None Text
          }
    , T.trait
          { name = "Siege Monster"
          , description =
              "The tarrasque deals double damage to objects and structures."
          , effectKind = None Text
          }
    ]
  }
}
