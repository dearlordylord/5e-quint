-- Javelin of Lightning — SRD 5.2.1 magic weapon template (uncommon).
--
-- RAW (magic-items.md):
--   "Each time you make an attack roll with this magic weapon and hit,
--    you can have it deal Lightning damage instead of Piercing damage."
--   "When you throw this weapon at a target no farther than 120 feet
--    from you, you can forgo making a ranged attack roll and instead
--    turn the weapon into a bolt of lightning. This bolt forms a
--    5-foot-wide Line between you and the target. The target and each
--    other creature in the Line (excluding you) makes a DC 13 Dexterity
--    saving throw, taking 4d6 Lightning damage on a failed save or half
--    as much damage on a successful one. Immediately after dealing this
--    damage, the weapon reappears in your hand."
--   "This property can't be used again until the next dawn."
--
-- It is a Javelin with magic on it, so its own record gives everything
-- else about the weapon.

let javelin =
      { kind = "weapon_template"
      , template = "named_weapon_magic"
      , id = "magic_item_javelin_of_lightning"
      , name = "Javelin of Lightning"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Javelin of Lightning"
          }

      , weaponApplicability =
          { kind = "named_weapon", weaponId = "weapon_javelin" }
      , variants =
          [ { id = "magic_item_javelin_of_lightning"
            , name = "Javelin of Lightning"
            , magic =
                { rarity = "uncommon"
                , attunement = { requiresAttunement = False }
                , mechanics =
                    { family = "thrown_weapon_bolt"
                    , hitDamage =
                        { kind = "replace_damage_type"
                        , from = "piercing"
                        , to = "lightning"
                        , choice = "wielder_may"
                        }
                    , activationCost = { kind = "replace_attack" }
                    , resource =
                        { kind = "use_count"
                        , cap = { kind = "fixed", uses = 1 }
                        }
                    , resetCadence = { kind = "dawn" }
                    , bolt =
                        { targetRangeFeet = 120
                        , line =
                            { between = "thrower_and_target"
                            , widthFeet = 5
                            }
                        , save =
                            { ability = "dex"
                            , dc = { kind = "fixed", dc = 13 }
                            }
                        , damage =
                            { damageType = "lightning"
                            , amount = { dice = 4, dieSize = 6 }
                            }
                        , onSuccess = { kind = "half_damage" }
                        }
                    , afterward = { kind = "returns_to_hand" }
                    }
                , destruction = { kind = "none" }
                }
            }
          ]
      }

in  javelin
