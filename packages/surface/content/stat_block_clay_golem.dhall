let T = ./_stat_block_types.dhall
in  { challengeRating = 9
    , id = "stat_block_clay_golem"
    , kind = "statBlock"
    , name = "Clay Golem"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:3720-3807" }
    , statBlock =
        { abilityScores = { str = 20, dex = 9, con = 18, int = 3, wis = 8, cha = 1 }
        , ac = { value = { kind = "literal", value = 14 } }
        , actions =
            [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The golem makes two Slam attacks, or it makes three Slam attacks if it used Hasten this turn.", reason = "unsupported_action_shape" }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Slam", attackAbility = "str", attackBonus = +9, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 1, dieSize = 10, flat = Some +5, static = 10 }, rest = [ T.damage { damageType = "acid", dice = 1, dieSize = 12, flat = None Integer, static = 6 }, T.decreaseHitPointMaximumByDamageTaken { damageType = "acid" } ] } } }
            ]
        , bonusActions =
            [ T.resourceTextOnly { procedureOrdinal = 1, name = "Hasten", description = "The golem takes the Dash and Disengage actions.", reason = "unsupported_action_shape", resourceOrdinals = { first = 1, rest = [] : List Natural } }
            ]
        , traits = [ T.trait { name = "Acid Absorption", description = "Whenever the golem is subjected to Acid damage, it takes no damage and instead regains a number of Hit Points equal to the Acid damage dealt.", effectKind = (None Text) }, T.trait { name = "Berserk", description = "Whenever the golem starts its turn Bloodied, roll 1d6. On a 6, the golem goes berserk. On each of its turns while berserk, the golem attacks the nearest creature it can see. If no creature is near enough to move to and attack, the golem attacks an object. Once the golem goes berserk, it continues to be berserk until it is destroyed or it is no longer Bloodied.", effectKind = (None Text) }, T.trait { name = "Immutable Form", description = "The golem can't shape-shift.", effectKind = (None Text) }, T.trait { name = "Magic Resistance", description = "The golem has Advantage on saving throws against spells and other magical effects.", effectKind = (Some "saving_throw_advantage_against_spell_or_other_magical_effect") } ]
        , alignment = "unaligned"
        , communication = { kind = "spoken_and_understood", languages = { kind = "named_plus_other_languages", languages = [ "Common" ], additionalLanguages = 1 } }
        , creatureType = "construct"
        , hp = { kind = "literal", value = 123 }
        , initiative = { modifier = +3, score = 13 }
        , passivePerception = 9
        , savingThrowModifiers = [ { ability = "str", modifier = +5 }, { ability = "dex", modifier = -1 }, { ability = "con", modifier = +4 }, { ability = "int", modifier = -4 }, { ability = "wis", modifier = -1 }, { ability = "cha", modifier = -5 } ]
        , resistances = { kind = "fixed", damageTypes = [ "bludgeoning", "piercing", "slashing" ] }
        , immunities = { conditions = Some [ "charmed", "exhaustion", "frightened", "paralyzed", "petrified", "poisoned" ], damageTypes = Some [ "acid", "poison", "psychic" ] }
        , senses = [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
        , size = "large"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 30 }, hover = None Bool } ]
        , resources = [ T.resource { ordinal = 1, ownership = "shared", limit = (T.recharge { minimumRoll = 5 }) } ]
        }
    }
