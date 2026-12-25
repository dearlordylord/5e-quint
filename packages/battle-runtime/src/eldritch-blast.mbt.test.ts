import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleProcedureExecutionRefForSpellHoleForTest } from "./battle-runtime.test-support.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-independent-attack-sequence
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import { Hp, movementFeet, proficiencyBonus } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import eldritchBlastInput from "../../surface/content/eldritch_blast.json";

import {
  MBT_TEST_TIMEOUT_MS,
  booleanField,
  decodeWitnessProtocolState,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  fighterId,
  resolveBattleSubject,
  skeletonCreatureInit,
  skeletonId,
  testUnarmedStrikeDamageAttack,
} from "./battle-runtime.test-support.ts";
import {
  battleId,
  characterId,
  discoverBattleActCandidates,
  initiativeScore,
  snapshotBattle,
  startBattle,
  type BattleCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
} from "./index.ts";

// Production path: Eldritch Blast is admitted through the independent spell
// attack sequence support profile selected by `cantripSpellInvocationRef`;
// beam target, attack-roll, and damage holes are discovered with
// `discoverBattleActs` from `./index.ts`; fills are submitted through
// `resolveBattleSubject`; the resulting `BattleState` mutation and target hit
// points are observed with `snapshotBattle`.

type EldritchBlastMbtHole =
  | "TargetChoice"
  | "ObjectTargetChoice"
  | "AttackRoll"
  | "SpellDamageRoll";
type EldritchBlastMbtLastResult =
  | "init"
  | "needsHoles"
  | "resolved"
  | "invalid";
type EldritchBlastMbtLastInvalidReason =
  | ""
  | "invalidFill"
  | "staleSubject"
  | "wrongActor";

type EldritchBlastMbtProjection = {
  readonly actionAvailable: boolean;
  readonly targetHp: number;
  readonly holes: readonly EldritchBlastMbtHole[];
  readonly lastResult: EldritchBlastMbtLastResult;
  readonly lastInvalidReason: EldritchBlastMbtLastInvalidReason;
};

type TargetChoiceHole = Extract<BattleHole, { readonly kind: "targetChoice" }>;

const eldritchBlastUnit = decodeUnitRecordSync(eldritchBlastInput);
if (eldritchBlastUnit.kind !== "spell") {
  throw new Error("Expected Eldritch Blast spell Unit.");
}
const eldritchBlastSpell = eldritchBlastUnit satisfies SpellRecord;

const eldritchBlastDriverSchema = {
  init: {},
  doFillTwoCreatureTargets: {},
  doNameSecondTargetOutOfRange: {},
  doFillFirstAttackMiss: {},
  doFillFirstAttackHit: {},
  doFillFirstDamageLow: {},
  doFillSecondAttackMiss: {},
  doFillSecondAttackHit: {},
  doFillSecondDamageLow: {},
  doRejectStaleAfterResolved: {},
  step: {},
} as const;

function createEldritchBlastDriver() {
  return defineDriver(eldritchBlastDriverSchema, () => {
    let state = eldritchBlastBattle();
    let projectionState = state;
    const subject = eldritchBlastSubject(state);
    let fills: readonly BattleFill[] = [];
    let holes: readonly BattleHole[] = discoverEldritchBlastHoles(
      state,
      subject,
    );
    let lastResult: EldritchBlastMbtProjection["lastResult"] = "init";
    let lastInvalidReason: EldritchBlastMbtProjection["lastInvalidReason"] = "";

    function reset(): void {
      state = eldritchBlastBattle();
      projectionState = state;
      fills = [];
      holes = discoverEldritchBlastHoles(state, subject);
      lastResult = "init";
      lastInvalidReason = "";
    }

    function recordResult(result: BattleResolutionResult): void {
      lastResult = result.tag;
      if (result.tag === "resolved") {
        state = result.state;
        projectionState = result.state;
        holes = [];
        lastInvalidReason = "";
        return;
      }
      if (result.tag === "needsHoles") {
        projectionState = result.state;
        holes = battleResolutionHolesForTest(result);
        lastInvalidReason = "";
        return;
      }
      lastInvalidReason = eldritchBlastMbtInvalidReason(result.reason);
    }

    function submit(nextFills: readonly BattleFill[]): void {
      fills = fillsWithEldritchBlastSpellCastReactionFacts(holes, nextFills);
      recordResult(resolveBattleSubject({ state, subject, fills }));
    }

    return {
      init: reset,
      doFillTwoCreatureTargets: () => {
        const [firstTarget, secondTarget] =
          twoEldritchBlastTargetChoiceHoles(holes);
        submit([
          spellTargetChoiceFill(firstTarget),
          spellTargetChoiceFill(secondTarget),
        ]);
      },
      doNameSecondTargetOutOfRange: () => {
        const [firstTarget, secondTarget] =
          twoEldritchBlastTargetChoiceHoles(holes);
        recordResult(
          resolveBattleSubject({
            state,
            subject,
            fills: [
              spellTargetChoiceFill(firstTarget),
              spellTargetChoiceFill(secondTarget, 125),
            ],
          }),
        );
      },
      doFillFirstAttackMiss: () => {
        const attackRoll = requireEldritchBlastHole(holes, "attackRoll");
        submit([
          ...fills,
          attackRollFill(attackRoll, { total: 1, naturalD20: 1 }),
        ]);
      },
      doFillFirstAttackHit: () => {
        const attackRoll = requireEldritchBlastHole(holes, "attackRoll");
        submit([
          ...fills,
          attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        ]);
      },
      doFillFirstDamageLow: () => {
        const damage = requireEldritchBlastHole(holes, "rolledDice");
        submit([...fills, damageRollFillWithGroups(damage, [[4]])]);
      },
      doFillSecondAttackMiss: () => {
        const attackRoll = requireEldritchBlastHole(holes, "attackRoll");
        submit([
          ...fills,
          attackRollFill(attackRoll, { total: 1, naturalD20: 1 }),
        ]);
      },
      doFillSecondAttackHit: () => {
        const attackRoll = requireEldritchBlastHole(holes, "attackRoll");
        submit([
          ...fills,
          attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        ]);
      },
      doFillSecondDamageLow: () => {
        const damage = requireEldritchBlastHole(holes, "rolledDice");
        submit([...fills, damageRollFillWithGroups(damage, [[4]])]);
      },
      doRejectStaleAfterResolved: () => {
        recordResult(resolveBattleSubject({ state, subject, fills }));
      },
      step: () => {},
      getState: () =>
        projectEldritchBlastMbtState({
          state: projectionState,
          holes,
          lastResult,
          lastInvalidReason,
        }),
    };
  });
}

const eldritchBlastStateCheck = stateCheck(
  normalizeEldritchBlastQuintState,
  (spec: EldritchBlastMbtProjection, impl: EldritchBlastMbtProjection) => {
    expect(impl).toEqual(spec);
    return true;
  },
);

describe("Eldritch Blast MBT parity", () => {
  it(
    "replays Eldritch Blast beam sequencing",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-eldritch-blast.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createEldritchBlastDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(4),
        stateCheck: eldritchBlastStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeEldritchBlastQuintState(
  raw: unknown,
): EldritchBlastMbtProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: eldritchBlastHoleName,
    compareHoles: (left, right) => left.localeCompare(right),
  });

  return {
    actionAvailable: booleanField(state, "qActionAvailable"),
    targetHp: numberFromQuintInt(
      quintField(state, "qTargetHp"),
      "qState.qTargetHp",
    ),
    holes: protocol.holes,
    lastResult: eldritchBlastMbtLastResult(protocol.lastResult),
    lastInvalidReason: eldritchBlastMbtLastInvalidReason(
      protocol.lastInvalidReason,
    ),
  };
}

function projectEldritchBlastMbtState(input: {
  readonly state: BattleState;
  readonly holes: readonly BattleHole[];
  readonly lastResult: EldritchBlastMbtProjection["lastResult"];
  readonly lastInvalidReason: EldritchBlastMbtProjection["lastInvalidReason"];
}): EldritchBlastMbtProjection {
  const snapshot = snapshotBattle(input.state);
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === skeletonId,
  );
  if (target === undefined) {
    throw new Error("Expected Eldritch Blast target.");
  }
  return {
    actionAvailable: snapshot.turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    targetHp: target.hp,
    holes: projectUniqueEldritchBlastHoles(input.holes),
    lastResult: input.lastResult,
    lastInvalidReason: input.lastInvalidReason,
  };
}

function eldritchBlastBattle(): BattleState {
  return startBattleRight({
    battleId: battleId("battle-runtime-mbt-eldritch-blast"),
    combatants: [
      eldritchBlastCasterCreatureInit({ initiative: 20 }),
      skeletonCreatureInit({ initiative: 10 }),
    ],
  });
}

function eldritchBlastCasterCreatureInit(input: {
  readonly initiative: number;
}): BattleCreatureInit {
  return {
    combatantId: fighterId,
    displayName: "Eldritch Blast Caster",
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId("eldritch-blast-caster-character"),
      characterUnitRefs: [],
      classLevels: [{ className: "fighter", level: 5 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics({ str: 16 }),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: testUnarmedStrikeDamageAttack(),
      spellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "fighter",
          abilityModifier: 3,
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [eldritchBlastSpell],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    },
  };
}

function eldritchBlastSubject(
  state: BattleState,
): Extract<BattleSubject, { readonly tag: "actionSpell" }> {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Eldritch Blast character actor.");
  }
  const act = discoverBattleActCandidates(state).find((candidate) => {
    const subject = candidate.subject;
    return (
      subject.tag === "actionSpell" &&
      subject.actorId === fighterId &&
      actor.origin.execution.procedureBindings.some(
        (binding) =>
          binding.procedureRef === subject.procedureRef &&
          binding.procedure.kind === "spellInvocation" &&
          binding.procedure.execution.procedure === "spellAttackSequence",
      )
    );
  });
  if (act?.subject.tag !== "actionSpell") {
    throw new Error("Expected Eldritch Blast spell act.");
  }
  return act.subject;
}

function discoverEldritchBlastHoles(
  state: BattleState,
  subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>,
): readonly BattleHole[] {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.actorId === subject.actorId &&
      sameBattleSubject(candidate.subject, subject),
  );
  if (act === undefined) {
    throw new Error("Expected Eldritch Blast spell act.");
  }

  return act.initialHoles;
}

function twoEldritchBlastTargetChoiceHoles(
  holes: readonly BattleHole[],
): readonly [TargetChoiceHole, TargetChoiceHole] {
  const targets = holes.filter(
    (hole): hole is TargetChoiceHole => hole.kind === "targetChoice",
  );
  const first = targets[0];
  const second = targets[1];
  if (first === undefined || second === undefined || targets.length !== 2) {
    throw new Error("Expected exactly two Eldritch Blast target-choice holes.");
  }

  return [first, second];
}

function requireEldritchBlastHole<Kind extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: Kind,
): Extract<BattleHole, { kind: Kind }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }

  return hole;
}

function fillsWithEldritchBlastSpellCastReactionFacts(
  holes: readonly BattleHole[],
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const filledHoleIds = new Set(
    fills
      .filter((fill) => fill.kind === "targetSpatialFacts")
      .map((fill) => fill.holeId),
  );
  const spellCastReactionFactFills = holes.flatMap(
    (
      hole,
    ): readonly Extract<
      BattleFill,
      { readonly kind: "targetSpatialFacts" }
    >[] =>
      hole.kind === "targetSpatialFacts" && !filledHoleIds.has(hole.holeId)
        ? [
            {
              kind: "targetSpatialFacts",
              holeId: hole.holeId,
              spatialFacts: [],
            },
          ]
        : [],
  );
  return spellCastReactionFactFills.length === 0
    ? fills
    : [...fills, ...spellCastReactionFactFills];
}

function spellTargetChoiceFill(
  hole: TargetChoiceHole,
  distanceFeet = 30,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(hole);
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: skeletonId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: fighterId,
        targetId: skeletonId,
        sourceProcedureRef,
        distanceFeet: movementFeet(distanceFeet),
      },
      {
        kind: "rangedAttackEnemyProximity",
        attackerId: fighterId,
        procedureRef: sourceProcedureRef,
        enemies: [],
      },
    ],
  };
}

function projectUniqueEldritchBlastHoles(
  holes: readonly BattleHole[],
): readonly EldritchBlastMbtHole[] {
  return [...new Set(holes.flatMap(projectEldritchBlastHole))].sort();
}

function projectEldritchBlastHole(
  hole: BattleHole,
): readonly EldritchBlastMbtHole[] {
  if (hole.kind === "targetChoice") {
    return ["TargetChoice"];
  }
  if (hole.kind === "objectTargetChoice") {
    return ["ObjectTargetChoice"];
  }
  if (hole.kind === "attackRoll") {
    return ["AttackRoll"];
  }
  if (hole.kind === "rolledDice") {
    return ["SpellDamageRoll"];
  }
  if (hole.kind === "targetSpatialFacts") {
    return [];
  }

  throw new Error(`Eldritch Blast MBT does not model ${hole.kind} holes.`);
}

function eldritchBlastHoleName(raw: unknown): EldritchBlastMbtHole {
  const tag = quintVariantTag(raw);
  if (
    tag === "TargetChoice" ||
    tag === "ObjectTargetChoice" ||
    tag === "AttackRoll" ||
    tag === "SpellDamageRoll"
  ) {
    return tag;
  }

  throw new Error(`Unknown Quint Eldritch Blast hole variant: ${tag}`);
}

function eldritchBlastMbtLastResult(raw: unknown): EldritchBlastMbtLastResult {
  if (
    raw === "init" ||
    raw === "needsHoles" ||
    raw === "resolved" ||
    raw === "invalid"
  ) {
    return raw;
  }

  throw new Error(`Unknown Quint last result: ${String(raw)}.`);
}

function eldritchBlastMbtLastInvalidReason(
  raw: unknown,
): EldritchBlastMbtLastInvalidReason {
  if (
    raw === "" ||
    raw === "invalidFill" ||
    raw === "staleSubject" ||
    raw === "wrongActor"
  ) {
    return raw;
  }

  throw new Error(`Unknown Quint last invalid reason: ${String(raw)}.`);
}

function eldritchBlastMbtInvalidReason(
  reason: Extract<
    BattleResolutionResult,
    { readonly tag: "invalid" }
  >["reason"],
): EldritchBlastMbtLastInvalidReason {
  if (
    reason === "invalidFill" ||
    reason === "staleSubject" ||
    reason === "wrongActor"
  ) {
    return reason;
  }

  throw new Error(`Unexpected Eldritch Blast invalid reason: ${reason}`);
}

function startBattleRight(
  input: Parameters<typeof startBattle>[0],
): BattleState {
  const result = startBattle(input);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}
