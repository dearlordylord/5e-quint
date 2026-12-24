-- Potion of Healing (superior) — SRD 5.2.1 magic item (potion).

let potionOfHealing = ./_potion_of_healing.dhall

in  potionOfHealing
      { tier = "superior", rarity = "rare", dice = 8, flat = 8 }
