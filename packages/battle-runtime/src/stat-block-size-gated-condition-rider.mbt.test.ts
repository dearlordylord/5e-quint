import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { statBlockId as parseSharedStatBlockId } from "@dnd/shared/game-facts";
import {
  AbilityScore,
  Integer,
  movementFeet,
  NonNegativeInteger,
  PositiveInteger,
} from "@dnd/shared/types";
import { isDeepStrictEqual } from "node:util";

import { describe, expect, it } from "vitest";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";

import type {
  AuthoredExecutableProcedure,
  StatBlockRecord,
} from "@dnd/surface/surface/types";

import {
  MBT_TEST_TIMEOUT_MS,
  booleanField,
  decodeReducerRoute,
  decodeWitnessProtocolState,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintField,
  quintStateRecord,
  quintVariantMappedValue,
  reducerRouteDiscoverBattleActs,
  reducerRouteResolveBattleSubject,
  reducerRouteStartBattle,
  run,
  stateCheck,
  type MbtWitnessLastInvalidReason,
  type MbtWitnessLastResult,
  type ReducerRouteEvent,
  type ReducerRouteFill,
  type ReducerRouteOwnerGroup,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battleId,
  battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest,
  combatantId,
  damageRollFill,
  DieRollResult,
  discoverBattleActCandidates,
  nonSpellExecutableProcedureEntry,
  hasCondition,
  resolveBattleSubject,
  startBattleRight,
  statBlockCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleResolutionResult } from "./index.ts";

type SizeGatedConditionRiderHole = "TargetChoice" | "AttackRoll" | "DamageRoll";

type TargetSizeGate =
  | "mediumOrSmaller"
  | "larger"
  | "mediumOrSmallerProneImmune";

type SizeGatedConditionRiderProjection = {
  readonly targetHp: number;
  readonly targetProne: boolean;
  readonly targetSizeGate: TargetSizeGate;
  readonly holes: readonly SizeGatedConditionRiderHole[];
  readonly lastResult: MbtWitnessLastResult;
  readonly lastInvalidReason: MbtWitnessLastInvalidReason<"none">;
};
type SizeGatedConditionRiderRouteProjection =
  SizeGatedConditionRiderProjection & {
    readonly route: readonly ReducerRouteEvent[];
  };

type StatBlockAttack = Extract<
  AuthoredExecutableProcedure,
  { readonly kind: "attack_roll" }
>;

const actorId = combatantId("stat-block-size-rider-mbt-actor");
const targetId = combatantId("stat-block-size-rider-mbt-target");
const biteAttackName = "Bite";

const TARGET_SIZE_GATE_BY_TAG = {
  MediumOrSmallerTarget: "mediumOrSmaller",
  LargerTarget: "larger",
  MediumOrSmallerProneImmuneTarget: "mediumOrSmallerProneImmune",
} as const satisfies Readonly<Record<string, TargetSizeGate>>;

const HOLE_BY_TAG = {
  TargetChoice: "TargetChoice",
  AttackRoll: "AttackRoll",
  DamageRoll: "DamageRoll",
} as const satisfies Readonly<Record<string, SizeGatedConditionRiderHole>>;

const driverSchema = {
  initMediumOrSmallerTarget: {},
  initLargerTarget: {},
  initMediumOrSmallerProneImmuneTarget: {},
  doFillTargetChoice: {},
  doFillHitAttackRoll: {},
  doResolveDamage: {},
  step: {},
} as const;

function createSizeGatedConditionRiderDriver() {
  return createSizeGatedConditionRiderDriverWithProjection(
    (projection) => projection,
  );
}

function createSizeGatedConditionRiderRouteDriver() {
  return createSizeGatedConditionRiderDriverWithProjection(
    (projection, route) => ({ ...projection, route }),
  );
}

function createSizeGatedConditionRiderDriverWithProjection<State>(
  projectState: (
    projection: SizeGatedConditionRiderProjection,
    route: readonly ReducerRouteEvent[],
  ) => State,
) {
  return defineDriver<typeof driverSchema, State>(driverSchema, () => {
    let state = sizeGatedConditionRiderBattle("mediumOrSmaller");
    let resolutionState = state;
    let subject = attackSubject(state);
    let targetSizeGate: TargetSizeGate = "mediumOrSmaller";
    let holes: readonly BattleHole[] = [];
    let route: readonly ReducerRouteEvent[] = [];
    let targetChoice: Extract<
      BattleFill,
      { readonly kind: "targetChoice" }
    > | null = null;
    let attackRoll: Extract<
      BattleFill,
      { readonly kind: "attackRoll" }
    > | null = null;
    let lastResult: MbtWitnessLastResult = "init";

    function reset(nextTargetSizeGate: TargetSizeGate): void {
      state = sizeGatedConditionRiderBattle(nextTargetSizeGate);
      resolutionState = state;
      subject = attackSubject(state);
      targetSizeGate = nextTargetSizeGate;
      targetChoice = null;
      attackRoll = null;
      const result = resolveBattleSubject({
        state: resolutionState,
        subject,
        fills: [],
      });
      if (result.tag !== "needsHoles") {
        throw new Error(
          `Expected initial Stat Block size-gated condition target choice, got ${result.tag}.`,
        );
      }
      state = result.state;
      holes = battleResolutionHolesForTest(result);
      route = [
        reducerRouteStartBattle("battleActionEconomy"),
        reducerRouteDiscoverBattleActs({
          subject: "statBlockAction",
          holes,
          owner: "battleStatBlockAction",
        }),
      ];
      lastResult = "init";
    }

    function recordResult(
      result: BattleResolutionResult,
      routeFill: ReducerRouteFill,
      routeOwner: ReducerRouteOwnerGroup,
    ): void {
      const routeHoles =
        result.tag === "needsHoles"
          ? battleResolutionHolesForTest(result)
          : result.tag === "resolved"
            ? []
            : holes;
      if (result.tag === "resolved") {
        state = result.state;
        holes = [];
        route = [
          ...route,
          reducerRouteResolveBattleSubject({
            subject: "statBlockAction",
            fill: routeFill,
            holes: routeHoles,
            owner: routeOwner,
          }),
        ];
        lastResult = "resolved";
        return;
      }
      if (result.tag === "needsHoles") {
        state = result.state;
        holes = battleResolutionHolesForTest(result);
        route = [
          ...route,
          reducerRouteResolveBattleSubject({
            subject: "statBlockAction",
            fill: routeFill,
            holes: routeHoles,
            owner: routeOwner,
          }),
        ];
        lastResult = "needsHoles";
        return;
      }
      throw new Error(
        `Unexpected Stat Block size-gated condition MBT invalid result: ${result.reason}: ${result.message}`,
      );
    }

    function resolveCurrentSubject(input: {
      readonly fills: readonly BattleFill[];
      readonly routeFill: ReducerRouteFill;
      readonly routeOwner: ReducerRouteOwnerGroup;
    }): void {
      recordResult(
        resolveBattleSubject({
          state: resolutionState,
          subject,
          fills: input.fills,
        }),
        input.routeFill,
        input.routeOwner,
      );
    }

    return {
      initMediumOrSmallerTarget: () => reset("mediumOrSmaller"),
      initLargerTarget: () => reset("larger"),
      initMediumOrSmallerProneImmuneTarget: () =>
        reset("mediumOrSmallerProneImmune"),
      doFillTargetChoice: () => {
        targetChoice = targetChoiceFill(requireHole(holes, "targetChoice"));
        resolveCurrentSubject({
          fills: [targetChoice],
          routeFill: "targetChoice",
          routeOwner: "battleTargetSelection",
        });
      },
      doFillHitAttackRoll: () => {
        const selectedTargetChoice = requireTargetChoice(targetChoice);
        attackRoll = attackRollFillForHit(requireHole(holes, "attackRoll"));
        resolveCurrentSubject({
          fills: [selectedTargetChoice, attackRoll],
          routeFill: "attackRoll",
          routeOwner: "battleConditionLifecycle",
        });
      },
      doResolveDamage: () => {
        const selectedTargetChoice = requireTargetChoice(targetChoice);
        const selectedAttackRoll = requireAttackRoll(attackRoll);
        resolveCurrentSubject({
          fills: [
            selectedTargetChoice,
            selectedAttackRoll,
            damageRollFill(requireHole(holes, "rolledDice"), 1),
          ],
          routeFill: "rolledDice",
          routeOwner: "battleHitPoint",
        });
      },
      step: () => {},
      getState: () => {
        const projection = projectSizeGatedConditionRiderState({
          state,
          targetSizeGate,
          holes,
          lastResult,
        });
        return projectState(projection, route);
      },
    };
  });
}

function attackRollFillForHit(
  hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
): Extract<BattleFill, { readonly kind: "attackRoll" }> {
  return {
    kind: "attackRoll",
    holeId: hole.holeId,
    value: {
      total: 20,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(12) },
    },
  };
}

const sizeGatedConditionRiderStateCheck = stateCheck(
  normalizeSizeGatedConditionRiderQuintState,
  compareSizeGatedConditionRiderStates,
);
const sizeGatedConditionRiderRouteStateCheck = stateCheck(
  normalizeSizeGatedConditionRiderRouteQuintState,
  compareSizeGatedConditionRiderStates,
);

const sizeGatedConditionRiderDefaultMbtSteps = 3;

describe("Stat Block size-gated condition rider focused MBT", () => {
  it("discovers the authored Bite as the ordinary rolled attack", () => {
    const subject = attackSubject(
      sizeGatedConditionRiderBattle("mediumOrSmaller"),
    );
    expect(
      battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest(
        subject,
        "rolled",
      ),
    ).toBe(true);
  });

  it(
    "replays a hit applying Prone to a Medium-or-smaller target",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-stat-block-size-gated-condition-rider.mbt.qnt",
        ),
        init: "initMediumOrSmallerTarget",
        step: "step",
        driver: createSizeGatedConditionRiderDriver(),
        backend: "typescript",
        seed: process.env["QUINT_SEED"],
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(sizeGatedConditionRiderDefaultMbtSteps),
        stateCheck: sizeGatedConditionRiderStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "replays a hit withholding Prone from a larger target",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-stat-block-size-gated-condition-rider.mbt.qnt",
        ),
        init: "initLargerTarget",
        step: "step",
        driver: createSizeGatedConditionRiderDriver(),
        backend: "typescript",
        seed: process.env["QUINT_SEED"],
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(sizeGatedConditionRiderDefaultMbtSteps),
        stateCheck: sizeGatedConditionRiderStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "replays a hit withholding Prone from an immune Medium-or-smaller target",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-stat-block-size-gated-condition-rider.mbt.qnt",
        ),
        init: "initMediumOrSmallerProneImmuneTarget",
        step: "step",
        driver: createSizeGatedConditionRiderDriver(),
        backend: "typescript",
        seed: process.env["QUINT_SEED"],
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(sizeGatedConditionRiderDefaultMbtSteps),
        stateCheck: sizeGatedConditionRiderStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes a hit applying Prone to a Medium-or-smaller target",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-stat-block-size-gated-condition-rider.route.mbt.qnt",
        ),
        init: "initMediumOrSmallerTarget",
        step: "step",
        driver: createSizeGatedConditionRiderRouteDriver(),
        backend: "typescript",
        seed: process.env["QUINT_SEED"],
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(sizeGatedConditionRiderDefaultMbtSteps),
        stateCheck: sizeGatedConditionRiderRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes a hit withholding Prone from a larger target",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-stat-block-size-gated-condition-rider.route.mbt.qnt",
        ),
        init: "initLargerTarget",
        step: "step",
        driver: createSizeGatedConditionRiderRouteDriver(),
        backend: "typescript",
        seed: process.env["QUINT_SEED"],
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(sizeGatedConditionRiderDefaultMbtSteps),
        stateCheck: sizeGatedConditionRiderRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes a hit withholding Prone from an immune Medium-or-smaller target",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-stat-block-size-gated-condition-rider.route.mbt.qnt",
        ),
        init: "initMediumOrSmallerProneImmuneTarget",
        step: "step",
        driver: createSizeGatedConditionRiderRouteDriver(),
        backend: "typescript",
        seed: process.env["QUINT_SEED"],
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(sizeGatedConditionRiderDefaultMbtSteps),
        stateCheck: sizeGatedConditionRiderRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function attackSubject(
  state: BattleState,
): Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
> {
  const matchingActs = discoverBattleActCandidates(state).filter(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.action === "attack" &&
      candidate.subject.procedureRef !== undefined &&
      battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest(
        candidate.subject,
        "rolled",
      ),
  );
  if (matchingActs.length !== 1) {
    const attackSubjects = discoverBattleActCandidates(state).flatMap(
      (candidate) =>
        candidate.subject.tag === "action" &&
        candidate.subject.action === "attack"
          ? [candidate.subject]
          : [],
    );
    throw new Error(
      `Expected one rolled ${biteAttackName} attack act; discovered ${JSON.stringify(attackSubjects)}.`,
    );
  }
  const subject = matchingActs[0]?.subject;
  if (subject?.tag !== "action" || subject.action !== "attack") {
    throw new Error(`Expected the ${biteAttackName} attack subject.`);
  }
  return subject;
}

function sizeGatedConditionRiderBattle(
  targetSizeGate: TargetSizeGate,
): BattleState {
  return startBattleRight({
    battleId: battleId("stat-block-size-gated-condition-rider-mbt"),
    combatants: [
      statBlockCreatureInit({
        combatantId: actorId,
        statBlockName: "Stat Block Size-Gated Condition Attacker",
        initiative: 20,
        statBlock: sizeGatedConditionRiderAttackerStatBlock(),
      }),
      statBlockCreatureInit({
        combatantId: targetId,
        statBlockName: sizeGatedConditionRiderTargetDisplayName(targetSizeGate),
        initiative: 10,
        statBlock: sizeGatedConditionRiderTargetStatBlock(targetSizeGate),
      }),
    ],
  });
}

function sizeGatedConditionRiderAttackerStatBlock(): StatBlockRecord {
  return {
    id: parseSharedStatBlockId(
      "stat_block_size_gated_condition_rider_mbt_attacker",
    ),
    kind: "statBlock",
    name: "Stat Block Size-Gated Condition Attacker",
    challengeRating: 0.25,
    provenance: {
      kind: "synthetic-test",
      section: "size-gated condition rider attacker fixture",
    },
    statBlock: {
      size: "small",
      creatureType: "fey",
      alignment: { order: "chaotic", morality: "neutral" },
      ac: { value: { kind: "literal", value: PositiveInteger(15) } },
      hp: { kind: "literal", value: PositiveInteger(10) },
      speeds: [
        {
          kind: "walk",
          feet: { kind: "literal", value: PositiveInteger(30) },
        },
      ],
      abilityScores: {
        cha: AbilityScore.make(8),
        con: AbilityScore.make(10),
        dex: AbilityScore.make(15),
        int: AbilityScore.make(10),
        str: AbilityScore.make(8),
        wis: AbilityScore.make(8),
      },
      initiative: { modifier: Integer(2), score: NonNegativeInteger(12) },
      passivePerception: NonNegativeInteger(9),
      communication: {
        kind: "spoken_and_understood",
        languages: { kind: "named", languages: ["Common", "Goblin"] },
      },
      actions: [nonSpellExecutableProcedureEntry(1, biteAttack())],
    },
  };
}

function sizeGatedConditionRiderTargetStatBlock(
  targetSizeGate: TargetSizeGate,
): StatBlockRecord {
  return {
    id: sizeGatedConditionRiderTargetStatBlockId(targetSizeGate),
    kind: "statBlock",
    name: sizeGatedConditionRiderTargetDisplayName(targetSizeGate),
    challengeRating: 0.25,
    provenance: {
      kind: "synthetic-test",
      section: "size-gated condition rider target fixture",
    },
    statBlock: {
      size: targetSizeGate === "larger" ? "large" : "medium",
      creatureType: "fey",
      alignment: { order: "chaotic", morality: "neutral" },
      ac: { value: { kind: "literal", value: PositiveInteger(15) } },
      hp: { kind: "literal", value: PositiveInteger(20) },
      speeds: [
        {
          kind: "walk",
          feet: { kind: "literal", value: PositiveInteger(30) },
        },
      ],
      abilityScores: {
        cha: AbilityScore.make(8),
        con: AbilityScore.make(10),
        dex: AbilityScore.make(15),
        int: AbilityScore.make(10),
        str: AbilityScore.make(8),
        wis: AbilityScore.make(8),
      },
      initiative: { modifier: Integer(2), score: NonNegativeInteger(12) },
      passivePerception: NonNegativeInteger(9),
      communication: {
        kind: "spoken_and_understood",
        languages: { kind: "named", languages: ["Common", "Goblin"] },
      },
      ...(targetSizeGate === "mediumOrSmallerProneImmune"
        ? {
            immunities: decodeCreatureImmunityDeclarationSync({
              conditions: ["prone"],
            }),
          }
        : {}),
    },
  };
}

function sizeGatedConditionRiderTargetDisplayName(
  targetSizeGate: TargetSizeGate,
): string {
  if (targetSizeGate === "mediumOrSmaller") {
    return "Medium Size-Gated Condition Target";
  }
  if (targetSizeGate === "mediumOrSmallerProneImmune") {
    return "Prone-Immune Medium Size-Gated Condition Target";
  }
  return "Large Size-Gated Condition Target";
}

function sizeGatedConditionRiderTargetStatBlockId(
  targetSizeGate: TargetSizeGate,
): StatBlockRecord["id"] {
  if (targetSizeGate === "mediumOrSmaller") {
    return parseSharedStatBlockId(
      "stat_block_medium_size_gated_condition_rider_mbt_target",
    );
  }
  if (targetSizeGate === "mediumOrSmallerProneImmune") {
    return parseSharedStatBlockId(
      "stat_block_prone_immune_size_gated_condition_rider_mbt_target",
    );
  }
  return parseSharedStatBlockId(
    "stat_block_large_size_gated_condition_rider_mbt_target",
  );
}

function biteAttack(): StatBlockAttack {
  return {
    kind: "attack_roll",
    attackAbility: "str",
    attackBonus: { kind: "literal", value: Integer(4) },
    attackType: "melee",
    name: biteAttackName,
    onHit: [
      {
        amount: {
          kind: "fixed",
          expr: {
            dice: PositiveInteger(1),
            dieSize: 6,
            flat: Integer(2),
          },
          static: PositiveInteger(5),
        },
        damageType: "piercing",
        kind: "damage",
      },
      {
        condition: "prone",
        kind: "apply_condition_if_target_size_at_most",
        maxCreatureSize: "medium",
      },
    ],
    reachFeet: PositiveInteger(5),
  };
}

function targetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  if (hole.attack?.actorId !== actorId) {
    throw new Error("Expected typed Stat Block attack target selection facts.");
  }
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId,
        targetId,
        ...hole.attack.selection,
        distanceFeet: movementFeet(5),
      },
    ],
  };
}

function requireHole<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holesOfKind(holes, kind)[0];
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

function holesOfKind<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }>[] {
  return holes.filter(
    (hole): hole is Extract<BattleHole, { readonly kind: K }> =>
      hole.kind === kind,
  );
}

function requireTargetChoice(
  targetChoice: Extract<BattleFill, { readonly kind: "targetChoice" }> | null,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  if (targetChoice === null) {
    throw new Error(
      "Expected selected Stat Block size-gated condition target.",
    );
  }
  return targetChoice;
}

function requireAttackRoll(
  attackRoll: Extract<BattleFill, { readonly kind: "attackRoll" }> | null,
): Extract<BattleFill, { readonly kind: "attackRoll" }> {
  if (attackRoll === null) {
    throw new Error(
      "Expected selected Stat Block size-gated condition attack roll.",
    );
  }
  return attackRoll;
}

function projectSizeGatedConditionRiderState(input: {
  readonly state: BattleState;
  readonly targetSizeGate: TargetSizeGate;
  readonly holes: readonly BattleHole[];
  readonly lastResult: MbtWitnessLastResult;
}): SizeGatedConditionRiderProjection {
  const target = input.state.combatants.get(targetId);
  if (target === undefined) {
    throw new Error(`Expected combatant ${targetId}.`);
  }
  return {
    targetHp: Number(target.hp),
    targetProne: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "prone",
    ),
    targetSizeGate: input.targetSizeGate,
    holes: input.holes.map(projectSizeGatedConditionRiderHole).sort(),
    lastResult: input.lastResult,
    lastInvalidReason: "none",
  };
}

function projectSizeGatedConditionRiderHole(
  hole: BattleHole,
): SizeGatedConditionRiderHole {
  if (hole.kind === "targetChoice") return "TargetChoice";
  if (hole.kind === "attackRoll") return "AttackRoll";
  if (hole.kind === "rolledDice") return "DamageRoll";
  throw new Error(
    `Unexpected Stat Block size-gated condition MBT hole: ${hole.kind}`,
  );
}

function normalizeSizeGatedConditionRiderQuintState(
  raw: unknown,
): SizeGatedConditionRiderProjection {
  const state = quintStateRecord(raw);
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "qProtocol",
    noInvalidReason: "none",
    decodeHole: sizeGatedConditionRiderHole,
    compareHoles: (left, right) => left.localeCompare(right),
  });

  return {
    targetHp: numberFromQuintInt(state["qTargetHp"], "qTargetHp"),
    targetProne: booleanField(state, "qTargetProne"),
    targetSizeGate: quintVariantMappedValue(
      state["qTargetSizeGate"],
      "qTargetSizeGate",
      TARGET_SIZE_GATE_BY_TAG,
      "Stat Block size-gated condition target size gate",
    ),
    holes: protocol.holes,
    lastResult: protocol.lastResult,
    lastInvalidReason: protocol.lastInvalidReason,
  };
}

function normalizeSizeGatedConditionRiderRouteQuintState(
  raw: unknown,
): SizeGatedConditionRiderRouteProjection {
  const state = quintStateRecord(raw);
  return {
    ...normalizeSizeGatedConditionRiderQuintState(raw),
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function sizeGatedConditionRiderHole(
  raw: unknown,
): SizeGatedConditionRiderHole {
  return quintVariantMappedValue(
    raw,
    "qProtocol.holes",
    HOLE_BY_TAG,
    "Stat Block size-gated condition hole",
  );
}

function compareSizeGatedConditionRiderStates(
  quint: SizeGatedConditionRiderProjection,
  runtime: SizeGatedConditionRiderProjection,
): boolean {
  if (!isDeepStrictEqual(runtime, quint)) {
    throw new Error(
      `Stat Block size-gated condition MBT mismatch:\nruntime=${JSON.stringify(
        runtime,
      )}\nquint=${JSON.stringify(quint)}`,
    );
  }
  return true;
}
