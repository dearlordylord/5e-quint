-- Giant Ancestry (Goliath) — SRD 5.2.1 species trait.
--
-- RAW (character-origins.md:261-273, Goliath):
--   "You are descended from Giants. Choose one of the following benefits—a
--    supernatural boon from your ancestry; you can use the chosen benefit a
--    number of times equal to your Proficiency Bonus, and you regain all
--    expended uses when you finish a Long Rest"
--   Fire's Burn: "When you hit a target with an attack roll and deal damage
--    to it, you can also deal 1d10 Fire damage to that target."
--   Frost's Chill: "When you hit a target with an attack roll and deal damage
--    to it, you can also deal 1d6 Cold damage to that target and reduce its
--    Speed by 10 feet until the start of your next turn."
--   Hill's Tumble: "When you hit a Large or smaller creature with an attack
--    roll and deal damage to it, you can give that target the Prone
--    condition."
--   Cloud's Jaunt: "As a Bonus Action, you magically teleport up to 30 feet
--    to an unoccupied space you can see."
--   Stone's Endurance: "When you take damage, you can take a Reaction to roll
--    1d12. Add your Constitution modifier to the number rolled and reduce the
--    damage by that total."
--   Storm's Thunder: "When you take damage from a creature within 60 feet of
--    you, you can take a Reaction to deal 1d8 Thunder damage to that
--    creature."
--
-- Encoding:
--   • one benefit chosen with the species (choiceKey = giant_ancestry)
--   • Proficiency Bonus uses per Long Rest
--   • each benefit carries its effect

let Dice = { dice : Natural, dieSize : Natural }

let AfterHit =
      { trigger : Text
      , damage : Optional { dice : Dice, damageType : Text }
      , speed :
          Optional { change : { kind : Text, feet : Natural }, expires : Text }
      , condition : Optional { condition : Text, targetSizeAtMost : Text }
      }

let DamageTaken =
      { trigger : Text, reduction : { dice : Dice, abilityModifier : Text } }

let Retaliation =
      { trigger : Text
      , rangeFeet : Natural
      , damage : { dice : Dice, damageType : Text }
      }

let Teleport = { activation : Text, rangeFeet : Natural, destination : Text }

let Benefit =
      { id : Text
      , displayName : Text
      , afterHit : Optional AfterHit
      , damageTaken : Optional DamageTaken
      , retaliation : Optional Retaliation
      , teleport : Optional Teleport
      }

let hitDealingDamage = "attack_roll_hit_dealing_damage"

let giantAncestry =
      { kind = "species_trait"
      , id = "species_goliath_giant_ancestry"
      , name = "Giant Ancestry"
      , species = "goliath"
      , provenance =
        { kind = "srd-5.2.1", section = "character-origins.md:261-273" }
      , mechanics =
        { family = "species_ancestry_benefit_choice"
        , choiceKey = "giant_ancestry"
        , timing = "species_selection"
        , resource = { kind = "use_count", cap.kind = "proficiency_bonus" }
        , resetCadence.kind = "long_rest"
        , options =
          [ { id = "clouds_jaunt"
            , displayName = "Cloud's Jaunt"
            , afterHit = None AfterHit
            , damageTaken = None DamageTaken
            , retaliation = None Retaliation
            , teleport = Some
              { activation = "bonus_action"
              , rangeFeet = 30
              , destination = "unoccupied_space_you_can_see"
              }
            }
          , { id = "fires_burn"
            , displayName = "Fire's Burn"
            , damageTaken = None DamageTaken
            , retaliation = None Retaliation
            , teleport = None Teleport
            , afterHit = Some
              { trigger = hitDealingDamage
              , damage = Some
                { dice = { dice = 1, dieSize = 10 }, damageType = "fire" }
              , speed =
                  None
                    { change : { kind : Text, feet : Natural }
                    , expires : Text
                    }
              , condition =
                  None { condition : Text, targetSizeAtMost : Text }
              }
            }
          , { id = "frosts_chill"
            , displayName = "Frost's Chill"
            , damageTaken = None DamageTaken
            , retaliation = None Retaliation
            , teleport = None Teleport
            , afterHit = Some
              { trigger = hitDealingDamage
              , damage = Some
                { dice = { dice = 1, dieSize = 6 }, damageType = "cold" }
              , speed = Some
                { change = { kind = "reduce", feet = 10 }
                , expires = "start_of_your_next_turn"
                }
              , condition =
                  None { condition : Text, targetSizeAtMost : Text }
              }
            }
          , { id = "hills_tumble"
            , displayName = "Hill's Tumble"
            , damageTaken = None DamageTaken
            , retaliation = None Retaliation
            , teleport = None Teleport
            , afterHit = Some
              { trigger = hitDealingDamage
              , damage = None { dice : Dice, damageType : Text }
              , speed =
                  None
                    { change : { kind : Text, feet : Natural }
                    , expires : Text
                    }
              , condition = Some
                { condition = "prone", targetSizeAtMost = "large" }
              }
            }
          , { id = "stones_endurance"
            , displayName = "Stone's Endurance"
            , afterHit = None AfterHit
            , retaliation = None Retaliation
            , teleport = None Teleport
            , damageTaken = Some
              { trigger = "reaction_when_you_take_damage"
              , reduction =
                { dice = { dice = 1, dieSize = 12 }, abilityModifier = "con" }
              }
            }
          , { id = "storms_thunder"
            , displayName = "Storm's Thunder"
            , afterHit = None AfterHit
            , damageTaken = None DamageTaken
            , teleport = None Teleport
            , retaliation = Some
              { trigger = "reaction_when_you_take_damage_from_a_creature"
              , rangeFeet = 60
              , damage =
                { dice = { dice = 1, dieSize = 8 }, damageType = "thunder" }
              }
            }
          ] : List Benefit
        }
      }

in  giantAncestry
