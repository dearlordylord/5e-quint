-- Potion of Healing (supreme) — SRD 5.2.1 magic item (potion).

let potionOfHealing = ./_potion_of_healing.dhall

in  potionOfHealing
      { tier = "supreme", rarity = "very_rare", dice = 10, flat = 20 }
