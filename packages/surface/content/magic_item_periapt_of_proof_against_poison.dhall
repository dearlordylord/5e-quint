let periapt =
      { kind = "magic_item"
      , id = "magic_item_periapt_of_proof_against_poison"
      , name = "Periapt of Proof against Poison"
      , rarity = "rare"
      , requiresAttunement = True
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Periapt of Proof against Poison"
          }

      , mechanics =
          { family = "passive"
          , condition = { kind = "wearing_item" }
          , grants =
              [ { kind = "grant_condition_immunity"
                , condition = Some "poisoned"
                , damageType = None Text
                }
              , { kind = "grant_damage_immunity"
                , condition = None Text
                , damageType = Some "poison"
                }
              ]
          }
      , destruction = { kind = "none" }
      }

in  periapt
