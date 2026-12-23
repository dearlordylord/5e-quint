// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-drop-held-and-dash-away
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DROP_HELD_AND_DASH_AWAY
//
// A spell whose failed save makes a creature drop whatever it is holding (SRD
// 5.2.1 Spells, Fear). A character's loadout says what it holds, and the table
// says where each object lands; the table says what any other creature holds.
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { resourceCount, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleCompelledDropPositionHole,
  BattleDroppedObjectOutcome,
  BattleDroppedObjectSource,
  BattleFill,
  BattleHeldObjectFactsHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type {
  BattleObjectId,
  BattleTablePositionId,
  CombatantId,
} from "../identity.ts";
import { mapStatBlockExecutionForActor } from "./statblock.ts";
import { statBlockExecutionForActor } from "./stat-block-execution-for-actor.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";
import { canonicalHeldObjectIdsForActor } from "./compelled-behavior-discovery.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";

type SpellForcedDropHole =
  | BattleCompelledDropPositionHole
  | BattleHeldObjectFactsHole;

type SpellForcedDropFill = Extract<
  BattleFill,
  { readonly kind: SpellForcedDropHole["kind"] }
>;

type SpellForcedDropSource = Extract<
  BattleDroppedObjectSource,
  { readonly kind: "spell" }
>;

export type SpellForcedDropResolution =
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<SpellForcedDropHole>;
    }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
      readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
    };

function isSpellForcedDropFill(fill: BattleFill): fill is SpellForcedDropFill {
  return (
    fill.kind === "compelledDropPosition" || fill.kind === "heldObjectFacts"
  );
}

/**
 * The fills other than the forced drop's, which it checks itself against the
 * creatures that fail the save.
 */
export function withoutSpellForcedDropFills<Fill extends BattleFill>(
  fills: readonly Fill[],
  invocation: RuntimeSpellProcedureExecution,
): readonly Fill[] {
  return invocation.procedure === "saveGatedCondition" &&
    invocation.effect.kind === "dropHeldAndDashAway"
    ? fills.filter((fill) => !isSpellForcedDropFill(fill))
    : fills;
}

/** The targets drop what they hold, once the table has answered for each. */
export function resolveSpellForcedDrop(input: {
  readonly state: BattleState;
  readonly source: SpellForcedDropSource;
  readonly targetIds: readonly CombatantId[];
  readonly fills: readonly BattleFill[];
}): SpellForcedDropResolution {
  const fills = input.fills.filter(isSpellForcedDropFill);
  const answered = input.targetIds
    .flatMap((targetId) =>
      spellForcedDropHoles(input.state, input.source, targetId),
    )
    .map((hole) => ({
      hole,
      fill: fills.find(
        (fill) => fill.kind === hole.kind && fill.holeId === hole.holeId,
      ),
    }));
  if (
    fills.length !== answered.filter(({ fill }) => fill !== undefined).length
  ) {
    return {
      tag: "invalid",
      message:
        "Forced drop fills must each answer one hole of a creature that failed its save.",
    };
  }
  const missing = answered.flatMap(({ hole, fill }) =>
    fill === undefined ? [hole] : [],
  );
  if (isReadonlyArrayNonEmpty(missing)) {
    return { tag: "needsHoles", holes: missing };
  }
  const droppedGear = stateAfterReportedThrownGearDrops(input.state, answered);
  if (droppedGear.tag === "invalid") return droppedGear;
  return stateAfterForcedDrops(
    droppedGear.state,
    input.source,
    answered.flatMap(({ hole, fill }) =>
      fill === undefined ? [] : forcedDrops(hole, fill),
    ),
  );
}

/**
 * One position for each object a character holds. A form taken with Wild Shape
 * holds none of its character's equipment.
 */
function spellForcedDropHoles(
  state: BattleState,
  source: SpellForcedDropSource,
  actorId: CombatantId,
): readonly SpellForcedDropHole[] {
  const objectIds = canonicalHeldObjectIdsForActor(state, actorId);
  if (objectIds === null) {
    return [
      {
        ...forcedDropHoleIdentity("held-object-facts", source, actorId, []),
        kind: "heldObjectFacts",
        label: "Objects this creature is holding and drops",
        actorId,
        countedThrownGear: countedThrownGear(state, actorId),
      },
    ];
  }
  const actor = state.combatants.get(actorId);
  if (
    actor !== undefined &&
    combatantActiveDruidWildShape(state, actor) !== null
  ) {
    return [];
  }
  return objectIds.map((objectId) => ({
    ...forcedDropHoleIdentity("position", source, actorId, [objectId]),
    kind: "compelledDropPosition",
    label: "Where this held object falls in the creature's space",
    actorId,
    objectId,
  }));
}

function forcedDropHoleIdentity(
  question: string,
  source: SpellForcedDropSource,
  actorId: CombatantId,
  objectIds: readonly BattleObjectId[],
): Pick<SpellForcedDropHole, "holeId" | "holeInstanceKey"> {
  const key = JSON.stringify([
    `battle:spell-forced-drop:${question}`,
    source.sourceCombatantId,
    source.sourceProcedureRef,
    actorId,
    ...objectIds,
  ]);
  return { holeId: holeId(key), holeInstanceKey: holeInstanceKey(key) };
}

type ForcedDrop = {
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
  /** Where Battle keeps the object on the ground, for a character's equipment. */
  readonly positionId: BattleTablePositionId | null;
};

function forcedDrops(
  hole: SpellForcedDropHole,
  fill: SpellForcedDropFill,
): readonly ForcedDrop[] {
  const { actorId } = hole;
  if (fill.kind === "heldObjectFacts") {
    return fill.value.objectIds.map((objectId) => ({
      actorId,
      objectId,
      positionId: null,
    }));
  }
  return hole.kind === "compelledDropPosition"
    ? [{ actorId, objectId: hole.objectId, positionId: fill.value.positionId }]
    : [];
}

function stateAfterForcedDrops(
  state: BattleState,
  source: SpellForcedDropSource,
  drops: readonly ForcedDrop[],
): SpellForcedDropResolution {
  const dropped = new Set(
    drops.map(({ actorId, objectId }) => JSON.stringify([actorId, objectId])),
  );
  if (dropped.size !== drops.length) {
    return {
      tag: "invalid",
      message: "Held-object facts must not name an object twice.",
    };
  }
  const placed = battleStateWithGroundObjects(
    state,
    drops.flatMap(({ positionId, ...drop }) =>
      positionId === null ? [] : [{ ...drop, positionId, source }],
    ),
  );
  return placed.tag === "conflict"
    ? { tag: "invalid", message: placed.message }
    : {
        tag: "resolved",
        state: placed.state,
        droppedObjects: drops.map(({ actorId, objectId }) => ({
          kind: "objectDropped",
          actorId,
          objectId,
          source,
        })),
      };
}

/** Only Gear explicitly reported as held and dropped leaves the finite stock. */
function countedThrownGear(state: BattleState, actorId: CombatantId) {
  const execution = statBlockExecutionForActor(
    state,
    state.combatants.get(actorId),
  );
  return (execution?.resourcePools ?? []).flatMap((pool) =>
    pool.kind === "thrownWeapon"
      ? [
          {
            resourcePoolRef: pool.resourcePoolRef,
            remaining: pool.usesRemaining,
          },
        ]
      : [],
  );
}

type HeldFactsFill = Extract<
  SpellForcedDropFill,
  { readonly kind: "heldObjectFacts" }
>;
type ThrownGearReport = NonNullable<
  HeldFactsFill["value"]["droppedThrownGear"]
>[number];
type OfferedThrownGear = NonNullable<
  BattleHeldObjectFactsHole["countedThrownGear"]
>;

function thrownGearReportsMissingOrUnrelated(
  offered: OfferedThrownGear,
  reports: HeldFactsFill["value"]["droppedThrownGear"],
): boolean {
  if (offered.length > 0) return reports === undefined;
  return reports !== undefined && reports.length > 0;
}

function thrownGearReportInvalid(
  report: ThrownGearReport,
  fill: HeldFactsFill,
  objects: ReadonlySet<string>,
  pool: OfferedThrownGear[number] | undefined,
  total: number,
): boolean {
  return (
    pool === undefined ||
    !fill.value.objectIds.includes(report.objectId) ||
    objects.has(report.objectId) ||
    !Number.isSafeInteger(report.quantity) ||
    Number(report.quantity) <= 0 ||
    total > Number(pool.remaining)
  );
}

function reportedThrownGearTotals(
  hole: BattleHeldObjectFactsHole,
  fill: HeldFactsFill,
):
  | { readonly tag: "valid"; readonly totals: ReadonlyMap<string, number> }
  | { readonly tag: "invalid"; readonly message: string } {
  const offered = hole.countedThrownGear ?? [];
  const reports = fill.value.droppedThrownGear;
  if (thrownGearReportsMissingOrUnrelated(offered, reports)) {
    return {
      tag: "invalid",
      message:
        "Report which counted thrown Gear was held and dropped, using this hole's pools.",
    };
  }
  const totals = new Map<string, number>();
  const objects = new Set<string>();
  for (const report of reports ?? []) {
    const pool = offered.find(
      (pool) => pool.resourcePoolRef === report.resourcePoolRef,
    );
    const total =
      (totals.get(report.resourcePoolRef) ?? 0) + Number(report.quantity);
    if (thrownGearReportInvalid(report, fill, objects, pool, total)) {
      return {
        tag: "invalid",
        message:
          "Dropped thrown Gear must name distinct held objects and available quantities from the offered pools.",
      };
    }
    objects.add(report.objectId);
    totals.set(report.resourcePoolRef, total);
  }
  return { tag: "valid", totals };
}

function stateAfterReportedThrownGearDrops(
  state: BattleState,
  answered: readonly {
    readonly hole: SpellForcedDropHole;
    readonly fill: SpellForcedDropFill | undefined;
  }[],
):
  | { readonly tag: "resolved"; readonly state: BattleState }
  | { readonly tag: "invalid"; readonly message: string } {
  let next = state;
  for (const { hole, fill } of answered) {
    if (fill?.kind !== "heldObjectFacts" || hole.kind !== "heldObjectFacts")
      continue;
    const validation = reportedThrownGearTotals(hole, fill);
    if (validation.tag === "invalid") return validation;
    const totals = validation.totals;
    next = mapStatBlockExecutionForActor(next, hole.actorId, (execution) => ({
      ...execution,
      resourcePools: execution.resourcePools.map((pool) =>
        pool.kind === "thrownWeapon"
          ? {
              ...pool,
              usesRemaining: resourceCount(
                Number(pool.usesRemaining) -
                  (totals.get(pool.resourcePoolRef) ?? 0),
              ),
            }
          : pool,
      ),
    }));
  }
  return { tag: "resolved", state: next };
}
