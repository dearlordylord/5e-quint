let T = ./_stat_block_types.dhall
in  { challengeRating = 2
    , id = "stat_block_ettercap"
    , kind = "statBlock"
    , name = "Ettercap"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:5886-5972" }
    , statBlock =
        { abilityScores = { str = 14, dex = 15, con = 13, int = 7, wis = 12, cha = 8 }
        , ac = { value = { kind = "literal", value = 13 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +1 } } ] } } }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Bite", attackAbility = "str", attackBonus = +4, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 6, flat = Some +2, static = 5 }, rest = [ T.damage { damageType = "poison", dice = 1, dieSize = 4, flat = None Integer, static = 2 }, T.applyCondition { condition = "poisoned", expiresAt = T.sourceNextTurnStart } ] } } }
            , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Claw", attackAbility = "str", attackBonus = +4, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 2, dieSize = 4, flat = Some +2, static = 7 }, rest = [] : List T.Effect } } }
            , T.resourceTextOnly
                { procedureOrdinal = 4
                , name = "Web Strand (Recharge 5–6)"
                , description = "Dexterity Saving Throw: DC 12, one Large or smaller creature the ettercap can see within 30 feet. Failure: The target has the Restrained condition until the web is destroyed (AC 10; HP 5; Vulnerability to Fire damage; Immunity to Bludgeoning, Poison, and Psychic damage)."
                , reason = "unsupported_action_shape"
                , resourceOrdinals = { first = 1, rest = [] : List Natural }
                }
            ]
        , bonusActions =
            [ T.textOnly { procedureOrdinal = 1, name = "Reel", description = "The ettercap pulls one creature within 30 feet of itself that is Restrained by its Web Strand up to 25 feet straight toward itself.", reason = "unsupported_action_shape" } ]
        , traits =
            [ T.trait { name = "Spider Climb", description = "The ettercap can climb difficult surfaces, including along ceilings, without needing to make an ability check.", effectKind = None Text }
            , T.trait { name = "Web Walker", description = "The ettercap ignores movement restrictions caused by webs, and the ettercap knows the location of any other creature in contact with the same web.", effectKind = None Text }
            ]
        , alignment = { order = "neutral", morality = "evil" }
        , communication = { kind = "none" }
        , creatureType = "monstrosity"
        , hp = { kind = "literal", value = 44 }
        , initiative = { modifier = +2, score = 12 }
        , passivePerception = 13
        , savingThrowModifiers = [ { ability = "str", modifier = +2 }, { ability = "dex", modifier = +2 }, { ability = "con", modifier = +1 }, { ability = "int", modifier = -2 }, { ability = "wis", modifier = +1 }, { ability = "cha", modifier = -1 } ]
        , skillModifiers = [ { skill = "perception", modifier = 3 }, { skill = "stealth", modifier = 4 }, { skill = "survival", modifier = 3 } ]
        , senses = [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
        , size = "medium"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 30 }, hover = None Bool }, { kind = "climb", feet = { kind = "literal", value = 30 }, hover = None Bool } ]
        , resources = [ T.resource { ordinal = 1, ownership = "shared", limit = T.recharge { minimumRoll = 5 } } ]
        }
    }
