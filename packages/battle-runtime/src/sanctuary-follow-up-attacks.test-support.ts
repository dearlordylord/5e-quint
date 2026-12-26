// A Fighter hits a Goblin, then turns Cleave or Horde Breaker on a Skeleton
// that a Cleric's Sanctuary wards. A second Goblin stands beside the first.
import {
  battleId,
  characterSeed,
  goblinId,
  greataxeWeaponMasterySelections,
  huntersPreyUnitRef,
  masteryCleaveUnitRefs,
  skeletonId,
  startBattleRight,
  statBlockCreatureInit,
  testGreataxeAttack,
  testLongswordAttack,
} from "./battle-runtime.test-support.ts";
import { combatantId } from "./identity.ts";
import type { BattleHole, CombatantId } from "./index.ts";
import {
  sanctuaryCleric,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";

export const otherGoblinId = combatantId("other-goblin");

export const USES = [
  { use: "Cleave", weapon: "Greataxe" },
  { use: "Horde Breaker", weapon: "Longsword" },
] as const;
export type Use = (typeof USES)[number];

const fighter = ({ use }: Use) =>
  use === "Cleave"
    ? characterSeed({
        initiative: 20,
        characterUnitRefs: masteryCleaveUnitRefs(),
        weaponMasteries: greataxeWeaponMasterySelections(),
        attack: testGreataxeAttack(),
      })
    : characterSeed({
        initiative: 20,
        characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
        attack: testLongswordAttack(),
      });

type TargetHole = Extract<BattleHole, { readonly kind: "targetChoice" }>;
type FactRequest = NonNullable<TargetHole["targetSpatialFactRequest"]>;

/** What makes this creature the second target, as the question asks it. */
export function secondTargetFact(
  request: FactRequest,
  secondTargetId: CombatantId,
) {
  if (
    request.kind === "cleaveSecondTargetWithin5FeetOfFirstTarget" ||
    request.kind === "hordeBreakerSecondTargetEligible"
  ) {
    return { ...request, secondTargetId };
  }
  throw new Error(`Not a second target's question: ${request.kind}`);
}

/** The Fighter, the Goblin, the warded Skeleton, a second Goblin and the Cleric. */
export function wardedSkeletonBattle(use: Use) {
  return withSanctuaryOn(
    startBattleRight({
      battleId: battleId(`sanctuary-${use.weapon}`),
      combatants: [
        fighter(use),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Warded Skeleton",
          initiative: 9,
        }),
        statBlockCreatureInit({
          combatantId: otherGoblinId,
          statBlockName: "Other Goblin",
          initiative: 8,
        }),
        sanctuaryCleric(),
      ],
    }),
    skeletonId,
  );
}
