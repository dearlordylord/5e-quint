let T = ./_stat_block_types.dhall
in  { challengeRating = 3
    , id = "stat_block_bugbear_stalker"
    , kind = "statBlock"
    , name = "Bugbear Stalker"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:3145-3228" }
    , statBlock =
        { abilityScores = { str = 17, dex = 14, con = 14, int = 11, wis = 12, cha = 11 }
        , ac = { value = { kind = "literal", value = 15 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeOrRangedAttack { name = "Javelin", attackAbility = "str", attackBonus = +5, reachFeet = 10, rangeFeet = { normal = 30, long = 120 }, thrownWeapon = Some (T.thrownFromGear { gearOrdinal = 2 }), onHit = { first = T.damage { damageType = "piercing", dice = 3, dieSize = 6, flat = Some +3, static = 13 }, rest = [] : List T.Effect } } }
            , T.executable { procedureOrdinal = 3, procedure = T.withAdvantageWhen T.AttackAdvantageCircumstance.target_is_grappled_by_source (T.meleeAttack { name = "Morningstar", attackAbility = "str", attackBonus = +5, reachFeet = 10, onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 8, flat = Some +3, static = 12 }, rest = [] : List T.Effect } }) }
            ]
        , bonusActions =
            [ T.textOnly { procedureOrdinal = 1, name = "Quick Grapple", description = "Dexterity Saving Throw: DC 13, one Medium or smaller creature the bugbear can see within 10 feet. Failure: The target has the Grappled condition (escape DC 13).", reason = "unsupported_action_shape" } ]
        , traits = [ T.trait { name = "Abduct", description = "The bugbear needn't spend extra movement to move a creature it is grappling.", effectKind = None Text } ]
        , alignment = { order = "chaotic", morality = "evil" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Common", "Goblin" ] } }
        , creatureType = "fey"
        , creatureTypeTags = [ "goblinoid" ]
        , gear = [ { item = "Chain Shirt", quantity = None Natural }, { item = "Javelin", quantity = Some 6 }, { item = "Morningstar", quantity = None Natural } ]
        , hp = { kind = "literal", value = 65 }
        , initiative = { modifier = +2, score = 12 }
        , passivePerception = 11
        , savingThrowModifiers = [ { ability = "str", modifier = +3 }, { ability = "dex", modifier = +2 }, { ability = "con", modifier = +4 }, { ability = "int", modifier = +0 }, { ability = "wis", modifier = +3 }, { ability = "cha", modifier = +0 } ]
        , senses = [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
        , skillModifiers = [ { skill = "stealth", modifier = 6 }, { skill = "survival", modifier = 3 } ]
        , size = "medium"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 30 }, hover = None Bool } ]
        }
    }
