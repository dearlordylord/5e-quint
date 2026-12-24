// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-restoration
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.owned-consumable-restoration
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_RESTORATION

module ownedRestorationPotionCoreExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import ownedPotionUseCore.* from "./owned-potion-use-core"
  import ownedRestorationPotionCore.* from "./owned-restoration-potion-core"

  pure val elixirOfHealth: RestorationPotion = {
    conditions: Set("blinded", "deafened", "paralyzed", "poisoned"),
    allExhaustion: false,
  }
  pure val vitality: RestorationPotion = {
    conditions: Set("poisoned"),
    allExhaustion: true,
  }

  pure val potionHolder: OwnedPotionState[str] = {
    turn: initialTurnProcedureState,
    ownedVials: Set("first vial", "second vial"),
  }
  pure val administered: PotionUseFacts[str, str] = {
    offer: { occurrence: 1, vial: "first vial", recipient: "adjacent creature" },
    administrator: "holder",
    vialAccessible: true,
    recipientDistanceFeet: 5,
    recipientSwallowsPotion: true,
    recipientDead: false,
  }
  pure val sick: RestorationRecipient = {
    conditions: Set("blinded", "charmed", "deafened", "paralyzed", "poisoned", "prone"),
    exhaustionLevel: 3,
  }

  run test_elixir_of_health_ends_four_conditions_and_keeps_exhaustion = {
    assert(match useOwnedRestorationPotion(potionHolder, administered, elixirOfHealth, sick) {
      | RejectedRestorationPotionUse => false
      | ResolvedRestorationPotionUse(result) => all {
          result.state.turn == { ...potionHolder.turn, bonusActionAvailable: false },
          result.state.ownedVials == Set("second vial"),
          result.recipient == { conditions: Set("charmed", "prone"), exhaustionLevel: 3 },
        }
    })
  }

  run test_vitality_removes_every_exhaustion_level_and_poisoned = {
    all {
      assert(afterRestoration(sick, vitality) == {
        conditions: sick.conditions.exclude(Set("poisoned")),
        exhaustionLevel: 0,
      }),
      assert(afterRestoration({ conditions: Set(), exhaustionLevel: 0 }, vitality)
        == { conditions: Set(), exhaustionLevel: 0 }),
    }
  }

  run test_restoration_potion_is_used_once_and_needs_a_living_creature_that_swallows_it = {
    all {
      assert(Set(
        { ...administered, recipientDead: true },
        { ...administered, recipientSwallowsPotion: false },
        { ...administered, recipientDistanceFeet: 6 },
      ).forall(facts =>
        useOwnedRestorationPotion(potionHolder, facts, vitality, sick)
          == RejectedRestorationPotionUse)),
      assert(match useOwnedRestorationPotion(potionHolder, administered, vitality, sick) {
        | RejectedRestorationPotionUse => false
        | ResolvedRestorationPotionUse(result) =>
            useOwnedRestorationPotion(
              { ...result.state, turn: startTurn(result.state.turn) },
              administered, vitality, result.recipient,
            ) == RejectedRestorationPotionUse
      }),
    }
  }
}
