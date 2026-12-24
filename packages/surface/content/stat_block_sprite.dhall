let T = ./_stat_block_types.dhall
in  { challengeRating = 0.25
    , id = "stat_block_sprite"
    , kind = "statBlock"
    , name = "Sprite"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:16262-16334" }
    , statBlock =
        { abilityScores = { str = 3, dex = 18, con = 10, int = 14, wis = 13, cha = 11 }
        , ac = { value = { kind = "literal", value = 15 } }
        , actions = 
            [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Needle Sword", attackAbility = "dex", attackBonus = +6, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 4, flat = Some +4, static = 6 }, rest = [] : List T.Effect } } }
            , T.executable { procedureOrdinal = 2, procedure = T.rangedAttack { name = "Enchanting Bow", attackAbility = "dex", attackBonus = +6, rangeFeet = { normal = 40, long = 160 }, ammunition = None Text, onHit = { first = T.staticDamage { damageType = "piercing", static = 1 }, rest = [ T.applyCondition { condition = "charmed", expiresAt = T.sourceNextTurnStart } ] } } }
            , T.textOnly { procedureOrdinal = 3, name = "Heart Sight", description = "Charisma Saving Throw: DC 10, one creature within 5 feet the sprite can see (Celestials, Fiends, and Undead automatically fail the save). Failure: The sprite knows the target's emotions and alignment.", reason = "unsupported_action_shape" }
            , T.textOnly { procedureOrdinal = 4, name = "Invisibility", description = "The sprite casts Invisibility on itself, requiring no spell components and using Charisma as the spellcasting ability.", reason = "unsupported_procedure_family" }
            ]
        , alignment = { order = "neutral", morality = "good" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Common", "Elvish", "Sylvan" ] } }
        , creatureType = "fey"
        , hp = { kind = "literal", value = 10 }
        , initiative = { modifier = +4, score = 14 }
        , passivePerception = 13
        , savingThrowModifiers = [ { ability = "str", modifier = -4 }, { ability = "dex", modifier = +4 }, { ability = "con", modifier = +0 }, { ability = "int", modifier = +2 }, { ability = "wis", modifier = +1 }, { ability = "cha", modifier = +0 } ]
        , skillModifiers = [ { skill = "perception", modifier = 3 }, { skill = "stealth", modifier = 8 } ]
        , size = "tiny"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 10 }, hover = None Bool }, { kind = "fly", feet = { kind = "literal", value = 40 }, hover = None Bool } ]
        }
    }
