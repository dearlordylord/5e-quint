let T = ./_stat_block_types.dhall
in  { challengeRating = 1
    , id = "stat_block_quasit"
    , kind = "statBlock"
    , name = "Quasit"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:13645-13725" }
    , statBlock =
        { abilityScores = { str = 5, dex = 17, con = 10, int = 7, wis = 10, cha = 10 }
        , ac = { value = { kind = "literal", value = 13 } }
        , actions = 
            [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Rend", attackAbility = "dex", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 1, dieSize = 4, flat = Some +3, static = 5 }, rest = [ T.applyCondition { condition = "poisoned", expiresAt = T.sourceNextTurnStart } ] } } }
            , T.textOnly { procedureOrdinal = 2, name = "Invisibility", description = "The quasit casts Invisibility on itself, requiring no spell components and using Charisma as the spellcasting ability.", reason = "unsupported_procedure_family" }
            , T.resourceTextOnly { procedureOrdinal = 3, name = "Scare", description = "Wisdom Saving Throw: DC 10, one creature within 20 feet. Failure: The target has the Frightened condition. At the end of each of its turns, the target repeats the save, ending the effect on itself on a success. After 1 minute, it succeeds automatically.", reason = "unsupported_action_shape", resourceOrdinals = { first = 1, rest = [] : List Natural } }
            , T.textOnly { procedureOrdinal = 4, name = "Shape-Shift", description = "The quasit shape-shifts to resemble a bat (Speed 10 ft., Fly 40 ft.), a centipede (40 ft., Climb 40 ft.), or a toad (40 ft., Swim 40 ft.), or it returns to its true form. Its game statistics are the same in each form, except for its Speed. Any equipment it is wearing or carrying isn't transformed.", reason = "unsupported_procedure_family" }
            ]
        , traits = [ T.trait { name = "Magic Resistance", description = "The quasit has Advantage on saving throws against spells and other magical effects.", effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect" } ]
        , alignment = { order = "chaotic", morality = "evil" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Abyssal", "Common" ] } }
        , creatureType = "fiend"
        , creatureTypeTags = [ "demon" ]
        , hp = { kind = "literal", value = 25 }
        , immunities = { conditions = [ "poisoned" ], damageTypes = [ "poison" ] }
        , initiative = { modifier = +3, score = 13 }
        , passivePerception = 10
        , resistances = { kind = "fixed", damageTypes = [ "cold", "fire", "lightning" ] }
        , resources = [ T.resource { ordinal = 1, ownership = "shared", limit = T.daily { uses = 1 } } ]
        , savingThrowModifiers = [ { ability = "str", modifier = -3 }, { ability = "dex", modifier = +3 }, { ability = "con", modifier = +0 }, { ability = "int", modifier = -2 }, { ability = "wis", modifier = +0 }, { ability = "cha", modifier = +0 } ]
        , skillModifiers = [ { skill = "stealth", modifier = 5 } ]
        , senses = [ { kind = "darkvision", rangeFeet = 120, qualifier = None Text } ]
        , size = "tiny"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 40 }, hover = None Bool } ]
        }
    }
