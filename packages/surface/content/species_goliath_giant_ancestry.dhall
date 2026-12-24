-- Giant Ancestry (Goliath) — SRD 5.2.1 species trait.
--
-- RAW (character-origins.md:261-273, Goliath):
--   "You are descended from Giants. Choose one of the following benefits—a
--    supernatural boon from your ancestry; you can use the chosen benefit a
--    number of times equal to your Proficiency Bonus, and you regain all
--    expended uses when you finish a Long Rest"
--   Benefits: Cloud's Jaunt, Fire's Burn, Frost's Chill, Hill's Tumble,
--   Stone's Endurance, Storm's Thunder.
--
-- Encoding:
--   • one benefit chosen with the species (choiceKey = giant_ancestry)
--   • Proficiency Bonus uses per Long Rest
--   • each option carries only its identity; the benefits' effects are not
--     encoded yet

let option = \(id : Text) -> \(displayName : Text) -> { id, displayName }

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
          [ option "clouds_jaunt" "Cloud's Jaunt"
          , option "fires_burn" "Fire's Burn"
          , option "frosts_chill" "Frost's Chill"
          , option "hills_tumble" "Hill's Tumble"
          , option "stones_endurance" "Stone's Endurance"
          , option "storms_thunder" "Storm's Thunder"
          ]
        }
      }

in  giantAncestry
