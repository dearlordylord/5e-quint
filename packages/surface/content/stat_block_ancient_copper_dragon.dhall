let T = ./_stat_block_types.dhall
in  { challengeRating = 21
    , id = "stat_block_ancient_copper_dragon"
    , kind = "statBlock"
    , name = "Ancient Copper Dragon"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:4376-4471" }
    , statBlock =
        { abilityScores = { str = 27, dex = 12, con = 25, int = 20, wis = 17, cha = 22 }
        , ac = { value = { kind = "literal", value = 21 } }
        , actions =
            [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The dragon makes three Rend attacks. It can replace one attack with a use of (A) Slowing Breath or (B) Spellcasting to cast Mind Spike (level 5 version).", reason = "unsupported_action_shape" }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Rend", attackAbility = "str", attackBonus = +15, reachFeet = 15, onHit = { first = T.damage { damageType = "slashing", dice = 2, dieSize = 10, flat = (Some +8), static = 19 }, rest = [ T.damage { damageType = "acid", dice = 2, dieSize = 8, flat = (None Integer), static = 9 } ] } } }
            , T.resourceExecutable { procedureOrdinal = 3, procedure = T.NonSpellProcedure.saveArea { name = "Acid Breath", ability = "dex", dc = 22, area = (T.line { lengthFeet = 90, widthFeet = 10 }), onFail = (T.damage { damageType = "acid", dice = 14, dieSize = 8, flat = (None Integer), static = 63 }), onSuccess = { kind = "half_damage" } }, resourceOrdinals = { first = 1, rest = [] : List Natural } }
            , T.textOnly { procedureOrdinal = 4, name = "Slowing Breath", description = "Constitution Saving Throw: DC 22, each creature in a 90-foot Cone. Failure: The target can't take Reactions; its Speed is halved; and it can take either an action or a Bonus Action on its turn, not both. This effect lasts until the end of its next turn.", reason = "unsupported_action_shape" }
            , T.executable { procedureOrdinal = 5, procedure = T.spellcasting { name = "Spellcasting", ability = "cha", spellSaveDc = (Some { kind = "fixed", dc = 21 }), spellAttackBonus = (None { kind : Text, value : Integer }), components = T.noMaterialComponents, groups = { first = T.atWill { spells =
                      { first = -- RAW: monsters-A-Z.md:4376-4471 — At Will: Detect Magic.
                        T.spellRef { spellId = "detect_magic", count = (None Natural), castAtLevel = (None Natural) }
                      , rest = [ -- RAW: monsters-A-Z.md:4376-4471 — At Will: Mind Spike.
                        T.spellRef { spellId = "mind_spike", count = (None Natural), castAtLevel = (Some 5) }
                      , -- RAW: monsters-A-Z.md:4376-4471 — At Will: Minor Illusion.
                        T.spellRef { spellId = "minor_illusion", count = (None Natural), castAtLevel = (None Natural) }
                      , -- RAW: monsters-A-Z.md:4376-4471 — At Will: Shapechange, Beast or Humanoid form only with the printed restrictions.
                        T.restrictedSpellRef { spellId = "shapechange", count = (None Natural), castAtLevel = (None Natural), restriction = { authoredExpression = "Beast or Humanoid form only, no Temporary Hit Points gained from the spell, and no Concentration or Temporary Hit Points required to maintain the spell", deltas = { first = T.beastOrHumanoidTransformationForms, rest = [ T.noTransformationTemporaryHitPoints, T.noConcentrationRequirement ] : List T.InvocationDelta } } }
                      ] } }
                  , rest = [ T.limited { resourceOrdinals = { first = 2 , rest = [] : List Natural }, spells =
                      { first = -- RAW: monsters-A-Z.md:4376-4471 — 1/Day Each: Greater Restoration.
                        T.spellRef { spellId = "greater_restoration", count = (None Natural), castAtLevel = (None Natural) }
                      , rest = [ -- RAW: monsters-A-Z.md:4376-4471 — 1/Day Each: Major Image.
                        T.spellRef { spellId = "major_image", count = (None Natural), castAtLevel = (None Natural) }
                      , -- RAW: monsters-A-Z.md:4376-4471 — 1/Day Each: Project Image.
                        T.spellRef { spellId = "project_image", count = (None Natural), castAtLevel = (None Natural) }
                      ] } }
                  ] } } }
            ]
        , legendaryActions = { uses = { kind = "lair_bonus", usesOutsideLair = 3, additionalUsesInLair = 1 }, entries = [ T.textOnly { procedureOrdinal = 1, name = "Giggling Magic", description = "Charisma Saving Throw: DC 21, one creature the dragon can see within 120 feet. Failure: 31 (9d6) Psychic damage. Until the end of its next turn, the target rolls 1d8 whenever it makes an ability check or attack roll and subtracts the number rolled from the D20 Test. Failure or Success: The dragon can't take this action again until the start of its next turn.", reason = "unsupported_action_shape" }, T.textOnly { procedureOrdinal = 2, name = "Mind Jolt", description = "The dragon uses Spellcasting to cast Mind Spike (level 5 version). The dragon can't take this action again until the start of its next turn.", reason = "unsupported_action_shape" }, T.textOnly { procedureOrdinal = 3, name = "Pounce", description = "The dragon moves up to half its Speed, and it makes one Rend attack.", reason = "unsupported_action_shape" } ] }
        , traits = [ T.succeedOnFailedSave { name = "Legendary Resistance (4/Day, or 5/Day in Lair)", description = "If the dragon fails a saving throw, it can choose to succeed instead.", uses = T.lairBonusUses { usesOutsideLair = 4, additionalUsesInLair = 1 } } ]
        , alignment = { order = "chaotic", morality = "good" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Common", "Draconic" ] } }
        , creatureType = "dragon"
        , creatureTypeTags = [ "metallic" ]
        , hp = { kind = "literal", value = 367 }
        , initiative = { modifier = +15, score = 25 }
        , passivePerception = 27
        , savingThrowModifiers = [ { ability = "str", modifier = +8 }, { ability = "dex", modifier = +8 }, { ability = "con", modifier = +7 }, { ability = "int", modifier = +5 }, { ability = "wis", modifier = +10 }, { ability = "cha", modifier = +6 } ]
        , immunities = { conditions = None (List Text), damageTypes = Some [ "acid" ] }
        , senses = [ { kind = "blindsight", rangeFeet = 60, qualifier = None Text }, { kind = "darkvision", rangeFeet = 120, qualifier = None Text } ]
        , skillModifiers = [ { skill = "deception", modifier = 13 }, { skill = "perception", modifier = 17 }, { skill = "stealth", modifier = 8 } ]
        , size = "gargantuan"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 40 }, hover = None Bool }, { kind = "climb", feet = { kind = "literal", value = 40 }, hover = None Bool }, { kind = "fly", feet = { kind = "literal", value = 80 }, hover = None Bool } ]
        , resources = [ T.resource { ordinal = 1, ownership = "shared", limit = (T.recharge { minimumRoll = 5 }) }, T.resource { ordinal = 2, ownership = "each", limit = (T.daily { uses = 1 }) } ]
        }
    }
