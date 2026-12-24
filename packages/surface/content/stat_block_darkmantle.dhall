let T = ./_stat_block_types.dhall
in  { challengeRating = 0.5
    , id = "stat_block_darkmantle"
    , kind = "statBlock"
    , name = "Darkmantle"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:4792-4862" }
    , statBlock =
        { abilityScores = { str = 16, dex = 12, con = 13, int = 2, wis = 10, cha = 5 }
        , ac = { value = { kind = "literal", value = 11 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Crush", attackAbility = "str", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 1, dieSize = 6, flat = Some +3, static = 6 }, rest = [ T.attachAndCover { maxCoveredCreatureSize = "medium", coveredCondition = "blinded", detachFeet = 5, detachDc = 13 } ] } } }
            , T.resourceTextOnly { procedureOrdinal = 2, name = "Darkness Aura (1/Day)", description = "Magical Darkness fills a 15-foot Emanation originating from the darkmantle. This effect lasts while the darkmantle maintains Concentration on it, up to 10 minutes. Darkvision can't penetrate this area, and no light can illuminate it.", reason = "unsupported_action_shape", resourceOrdinals = { first = 1, rest = [] : List Natural } }
            ]
        , alignment = "unaligned"
        , communication = { kind = "none" }
        , creatureType = "aberration"
        , hp = { kind = "literal", value = 22 }
        , initiative = { modifier = +3, score = 13 }
        , passivePerception = 10
        , savingThrowModifiers = [ { ability = "str", modifier = +3 }, { ability = "dex", modifier = +1 }, { ability = "con", modifier = +1 }, { ability = "int", modifier = -4 }, { ability = "wis", modifier = +0 }, { ability = "cha", modifier = -3 } ]
        , senses = [ { kind = "blindsight", rangeFeet = 60, qualifier = None Text } ]
        , skillModifiers = [ { skill = "stealth", modifier = 3 } ]
        , size = "small"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 10 }, hover = None Bool }, { kind = "fly", feet = { kind = "literal", value = 30 }, hover = None Bool } ]
        , resources = [ T.resource { ordinal = 1, ownership = "shared", limit = (T.daily { uses = 1 }) } ]
        }
    }
