let T = ./_stat_block_types.dhall
in  { challengeRating = 9
    , id = "stat_block_bone_devil"
    , kind = "statBlock"
    , name = "Bone Devil"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:2354-2434" }
    , statBlock =
        { abilityScores = { str = 18, dex = 16, con = 18, int = 13, wis = 14, cha = 16 }
        , ac = { value = { kind = "literal", value = 16 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +2 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +1 } } ] } } }
            , T.executable { procedureOrdinal = 2, procedure = (T.meleeAttack { name = "Claw", attackAbility = "str", attackBonus = +8, reachFeet = 10, onHit = { first = T.damage { damageType = "slashing", dice = 2, dieSize = 8, flat = (Some +4), static = 13 }, rest = [  ] : List T.Effect } }) }
            , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Infernal Sting", attackAbility = "str", attackBonus = +8, reachFeet = 10, onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 10, flat = Some +4, static = 15 }, rest = [ T.damage { damageType = "poison", dice = 4, dieSize = 8, flat = None Integer, static = 18 }, T.applyConditionPreventingHitPointRegain { condition = "poisoned", expiresAt = T.sourceNextTurnStart } ] } } }
            ]
        , traits =
            [ T.trait { name = "Diabolical Restoration", description = "If the devil dies outside the Nine Hells, its body disappears in sulfurous smoke, and it gains a new body instantly, reviving with all its Hit Points somewhere in the Nine Hells.", effectKind = None Text }
            , T.trait { name = "Magic Resistance", description = "The devil has Advantage on saving throws against spells and other magical effects.", effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect" }
            ]
        , alignment = { order = "lawful", morality = "evil" }
        , communication =
            { kind = "spoken_and_understood"
            , languages = { kind = "named", languages = [ "Infernal" ] }
            , telepathy = Some { rangeFeet = 120, response = None Text, requiresLanguageUnderstanding = None { kind : Text, languages : List Text } }
            }
        , creatureType = "fiend"
        , creatureTypeTags = [ "devil" ]
        , hp = { kind = "literal", value = 161 }
        , immunities = { conditions = Some [ "poisoned" ], damageTypes = Some [ "fire", "poison" ] }
        , initiative = { modifier = +7, score = 17 }
        , passivePerception = 12
        , resistances = { kind = "fixed", damageTypes = [ "cold" ] }
        , savingThrowModifiers = [ { ability = "str", modifier = +8 }, { ability = "dex", modifier = +3 }, { ability = "con", modifier = +4 }, { ability = "int", modifier = +5 }, { ability = "wis", modifier = +6 }, { ability = "cha", modifier = +7 } ]
        , senses = [ { kind = "darkvision", rangeFeet = 120, qualifier = Some "unimpeded_by_magical_darkness" } ]
        , skillModifiers = [ { skill = "deception", modifier = 7 }, { skill = "insight", modifier = 6 } ]
        , size = "large"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 40 }, hover = None Bool }, { kind = "fly", feet = { kind = "literal", value = 40 }, hover = None Bool } ]
        }
    }
