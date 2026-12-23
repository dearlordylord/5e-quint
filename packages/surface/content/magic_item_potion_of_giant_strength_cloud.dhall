-- Potion of Giant Strength (cloud) — SRD 5.2.1 magic item (potion).

let potionOfGiantStrength = ./_potion_of_giant_strength.dhall

in  potionOfGiantStrength
      { giant = "cloud"
      , idSuffix = "cloud"
      , score = +27
      , rarity = "very_rare"
      }
