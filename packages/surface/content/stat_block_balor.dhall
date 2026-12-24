let T = ./_stat_block_types.dhall
in { challengeRating = 19
    , id = "stat_block_balor"
    , kind = "statBlock"
    , name = "Balor"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:850-940" }
    , statBlock =
      { abilityScores =
        { cha = 22, con = 22, dex = 15, int = 20, str = 26, wis = 16 }
      , ac.value = { kind = "literal", value = 19 }
      , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +1 } } ] } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Flame Whip", attackAbility = "str", attackBonus = +14, reachFeet = 30, onHit = { first = T.damage { damageType = "force", dice = 3, dieSize = 6, flat = Some +8, static = 18 }, rest = [ T.damage { damageType = "fire", dice = 5, dieSize = 6, flat = None Integer, static = 17 }, T.pullTarget { distance = T.upToFeet 25, maxCreatureSize = Some "huge" }, T.conditionIfSize { condition = "prone", maxCreatureSize = "huge" } ] } } }
    , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Lightning Blade", attackAbility = "str", attackBonus = +14, reachFeet = 10, onHit = { first = T.damage { damageType = "force", dice = 3, dieSize = 8, flat = Some +8, static = 21 }, rest = [ T.damage { damageType = "lightning", dice = 4, dieSize = 10, flat = None Integer, static = 22 }, T.preventReactions ] } } }
    ]
  , alignment = { morality = "evil", order = "chaotic" }
      , bonusActions =
    [ T.textOnly { procedureOrdinal = 1, name = "Teleport", description = "The balor teleports itself or a willing demon within 10 feet of itself up to 60 feet to an unoccupied space the balor can see.", reason = "unsupported_action_shape" }
    ]
  , communication =
        { kind = "spoken_and_understood"
        , languages = { kind = "named", languages = [ "Abyssal" ] }
        , telepathy.rangeFeet = 120
        }
      , creatureType = "fiend"
      , creatureTypeTags = [ "demon" ]
      , hp = { kind = "literal", value = 287 }
      , immunities =
        { conditions = [ "charmed", "frightened", "poisoned" ]
        , damageTypes = [ "fire", "poison" ]
        }
      , initiative = { modifier = 14, score = 24 }
      , passivePerception = 19
      , skillModifiers = [ { skill = "perception", modifier = +9 } ]
      , resistances = { damageTypes = [ "cold", "lightning" ], kind = "fixed" }
      , savingThrowModifiers =
        [ { ability = "str", modifier = 8 }
        , { ability = "dex", modifier = 2 }
        , { ability = "con", modifier = 12 }
        , { ability = "int", modifier = 5 }
        , { ability = "wis", modifier = 9 }
        , { ability = "cha", modifier = 6 }
        ]
      , senses = [ { kind = "truesight", rangeFeet = 120 } ]
      , traits =
    [ T.trait { name = "Death Throes", description = "The balor explodes when it dies. Dexterity Saving Throw: DC 20, each creature in a 30-foot Emanation originating from the balor. Failure: 31 (9d6) Fire damage plus 31 (9d6) Force damage. Success: Half damage. Failure or Success: If the balor dies outside the Abyss, it gains a new body instantly, reviving with all its Hit Points somewhere in the Abyss.", effectKind = None Text }
    , T.trait { name = "Fire Aura", description = "At the end of each of the balor's turns, each creature in a 5-foot Emanation originating from the balor takes 13 (3d8) Fire damage.", effectKind = None Text }
    , T.succeedOnFailedSave { name = "Legendary Resistance (3/Day)", description = "If the balor fails a saving throw, it can choose to succeed instead.", uses = T.fixedUses { uses = 3 } }
    , T.trait { name = "Magic Resistance", description = "The balor has Advantage on saving throws against spells and other magical effects.", effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect" }
    ]
  , size = "huge"
      , speeds =
        [ { feet = { kind = "literal", value = 40 }, kind = "walk" }
        , { feet = { kind = "literal", value = 80 }, kind = "fly" }
        ]
      }
    }
