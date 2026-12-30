// A battle in which somebody wears a Necklace of Fireballs, and what a table
// answers when a bead is thrown.
import { unitId } from "@dnd/shared/game-facts";
import {
  DifficultyClass,
  OwnedItemInstanceIdSchema,
  movementFeet,
  resourceCount,
} from "@dnd/shared/types";
import {
  wornItemThrownDetonation,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "../antimagic-field.test-support.ts";
import {
  battleAreaId,
  battleId,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  combatantId,
  findHole,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "../battle-runtime.test-support.ts";
import { creatureReturnedToTrueForm } from "../active-effect/assumed-form.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import type { BattleHole, BattleState } from "../battle-state-execution.ts";
import {
  discoverBattleActs,
  type BattleRuntimeSession,
  type CombatantId,
} from "../index.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";

export const throwerId = combatantId("bead-thrower");
export const nearId = combatantId("bead-near");
export const farId = combatantId("bead-far");
export const instanceId = OwnedItemInstanceIdSchema.make("necklace:worn");

type Seed = Omit<
  Partial<Parameters<typeof characterSeed>[0]>,
  "combatantId" | "selectedLoadout"
>;

export const necklace = (beads: number): WornItem => ({
  instanceId,
  unitId: unitId("magic_item_necklace_of_fireballs"),
  benefits: [
    {
      kind: "thrownDetonation",
      detonation: {
        throwRangeFeet: movementFeet(60),
        radiusFeet: movementFeet(20),
        save: { ability: "dex", dc: DifficultyClass.make(15) },
        damage: {
          damageType: "fire",
          dieSize: 6,
          dice: 8,
          dicePerFurtherCharge: 1,
          maximumDice: 12,
        },
      },
      remaining: resourceCount(beads),
    },
  ],
});

export function necklaceSession({
  beads = 3,
  thrower = {},
  near = {},
  far = {},
  statBlocks = [],
}: {
  readonly beads?: number;
  readonly thrower?: Seed;
  readonly near?: Seed;
  readonly far?: Seed;
  readonly statBlocks?: readonly Parameters<typeof statBlockCreatureInit>[0][];
} = {}): BattleRuntimeSession {
  const other = { initiative: 10, currentHp: 60, maxHp: 60 };
  return startBattleSessionRight({
    battleId: battleId("battle:necklace-of-fireballs"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: null,
        ...thrower,
        combatantId: throwerId,
        selectedLoadout: { wornItems: [necklace(beads)] },
      }),
      characterSeed({ ...other, ...near, combatantId: nearId }),
      characterSeed({
        ...other,
        initiative: 5,
        ...far,
        combatantId: farId,
      }),
      ...statBlocks.map(statBlockCreatureInit),
    ],
  });
}

/** The offered throws, one for each number of beads. */
export function throws(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const { subject, initialHoles } = act;
    return subject.tag === "runtimeCommand" &&
      subject.command === "throwWornItemCharges"
      ? [{ act, subject, hole: findHole(initialHoles, "savingThrowOutcome") }]
      : [];
  });
}

export function throwOf(session: BattleRuntimeSession, charges = 1) {
  const act = throws(session).find(
    ({ subject }) => Number(subject.charges) === charges,
  );
  if (act === undefined)
    throw new Error(`Expected a throw of ${charges} beads.`);
  return act;
}

export type SaveFill = ReturnType<typeof savingThrowOutcomeFill>;
type Ignition = Extract<
  NonNullable<Extract<SaveFill["value"], { readonly area: object }>["area"]>,
  { readonly kind: "pointOriginSphereSaveDamageArea" }
>["objectIgnitionFacts"][number];

/** The table's creatures in the area, by whether each one saved. */
export function areaFill(
  hole: BattleHole,
  saved: readonly (readonly [CombatantId, boolean])[],
  objectIgnitionFacts: readonly Ignition[] = [],
): SaveFill {
  const { value, ...fill } = savingThrowOutcomeFill(
    hole,
    saved.map(([targetId, succeeded]) => ({
      targetId,
      succeeded,
      withoutRoll: true as const,
    })),
  );
  return {
    ...fill,
    value: {
      area: {
        kind: "pointOriginSphereSaveDamageArea",
        originAnchor: { kind: "tableSelectedPoint" },
        affectedTargetIds: saved.map(([targetId]) => targetId),
        objectIgnitionFacts,
      },
      outcomes: value.outcomes,
    },
  };
}

export function damageTo(
  before: BattleRuntimeSession,
  after: BattleState,
  id: CombatantId,
) {
  return requireCombatant(before.state, id).hp - requireCombatant(after, id).hp;
}

export function beadsLeft(state: BattleState, wearerId = throwerId) {
  const thrower = creatureReturnedToTrueForm(requireCombatant(state, wearerId));
  if (!isCharacterBattleCreatureState(thrower))
    throw new Error("Expected the necklace's wearer.");
  const [item] = thrower.origin.selectedLoadout.wornItems ?? [];
  if (item === undefined) throw new Error("Expected the necklace.");
  return Number(wornItemThrownDetonation(item)?.remaining ?? 0);
}

export function withEffect(
  session: BattleRuntimeSession,
  ownerId: CombatantId,
  effect: Parameters<typeof battleStateWithAllocatedEffectForTest>[0]["effect"],
) {
  return battleRuntimeSessionWithState(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId,
      effect,
    }),
  );
}

export function withAntimagicField(
  session: BattleRuntimeSession,
  id: CombatantId,
) {
  return withEffect(
    session,
    id,
    magicSuppressionEmanationEffectTemplateForTest({
      areaId: battleAreaId("necklace:antimagic"),
      aura: magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: id,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    }),
  );
}
