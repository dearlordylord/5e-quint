// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE

// RAW anchors:
// - equipment.md, Ammunition: an Ammunition-property weapon requires matching
//   ammunition and each attack expends one piece. Drawing the ammunition is
//   part of the attack, and a one-handed weapon needs a free hand to load.
// - monsters.md, Ammunition and Ranged Attacks: a monster that
//   requires ammunition carries the necessary ammunition.
// - magic-items.md, Ammunition, +1, +2, or +3: "You have a bonus to attack
//   rolls and damage rolls made with this piece of magic ammunition." The bonus
//   belongs to the piece, so each kind and bonus is its own stock, and an
//   attack fires from, and spends, the stock it names. "Once it hits a target,
//   the ammunition is no longer magical" needs no state here: the attack
//   expends the piece, hit or miss, and recovering spent pieces after a fight
//   is not modelled.
module ammunitionLifecycle {
  type AmmunitionKind =
    | ArrowAmmunition
    | BoltAmmunition
    | BulletAmmunition
    | NeedleAmmunition
    | SlingBulletAmmunition

  // magicBonus is 0 for a nonmagical piece, otherwise its +1, +2 or +3.
  type AmmunitionPiece = { ammunitionKind: AmmunitionKind, magicBonus: int }

  type AmmunitionStock = { piece: AmmunitionPiece, remaining: int }

  pure def nonmagicalAmmunition(kind: AmmunitionKind): AmmunitionPiece =
    { ammunitionKind: kind, magicBonus: 0 }

  pure def legalAmmunitionStock(stock: AmmunitionStock): bool = all {
    stock.piece.ammunitionKind.in(Set(
      ArrowAmmunition,
      BoltAmmunition,
      BulletAmmunition,
      NeedleAmmunition,
      SlingBulletAmmunition,
    )),
    stock.piece.magicBonus >= 0,
    stock.piece.magicBonus <= 3,
    stock.remaining >= 0,
  }

  pure def ammunitionRemaining(
    stock: AmmunitionStock,
    piece: AmmunitionPiece,
  ): int = if (stock.piece == piece) stock.remaining else 0

  pure def ammunitionAttackAvailable(
    stock: AmmunitionStock,
    piece: AmmunitionPiece,
  ): bool =
    legalAmmunitionStock(stock) and
    ammunitionRemaining(stock, piece) > 0

  // equipment.md "Ammunition" requires a free loading hand for a one-handed
  // weapon. "Two-Handed" requires two hands for the attack; those hands may
  // operate that same weapon, but may not hold or grapple something else.
  type AmmunitionHandUse =
    | AmmunitionHandFree
    | AmmunitionHandHoldsAttackingWeapon
    | AmmunitionHandOccupied

  type AmmunitionHands =
    | OneHandedLoadingHand(AmmunitionHandUse)
    | TwoHandedOperatingHands({ left: AmmunitionHandUse, right: AmmunitionHandUse })
    | AttackingWeaponGripUnavailable
    | StatBlockHandsNotStated

  pure def ammunitionCanBeDrawn(hands: AmmunitionHands): bool =
    match hands {
      | OneHandedLoadingHand(hand) => hand == AmmunitionHandFree
      | TwoHandedOperatingHands(operating) => all {
          operating.left != AmmunitionHandOccupied,
          operating.right != AmmunitionHandOccupied,
          operating.left == AmmunitionHandHoldsAttackingWeapon or
            operating.right == AmmunitionHandHoldsAttackingWeapon,
        }
      | AttackingWeaponGripUnavailable => false
      // Stat Blocks do not state individual hand occupancy (A64).
      | StatBlockHandsNotStated => true
    }

  pure def ammunitionAttackReady(
    stock: AmmunitionStock,
    piece: AmmunitionPiece,
    hands: AmmunitionHands,
  ): bool =
    ammunitionAttackAvailable(stock, piece) and
    ammunitionCanBeDrawn(hands)

  pure def ammunitionAfterAcceptedAttack(
    stock: AmmunitionStock,
    piece: AmmunitionPiece,
  ): AmmunitionStock =
    if (stock.piece == piece and stock.remaining > 0) {
      stock.with("remaining", stock.remaining - 1)
    } else {
      stock
    }
}
