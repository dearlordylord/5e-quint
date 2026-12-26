import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SPIRITUAL_WEAPON_ATTACK_PROXY
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-spiritual-weapon-attack-proxy
import { Result } from "effect";
import { describe, expect, it } from "vitest";
import {
  booleanField,
  decodeWitnessProtocolState,
  defineDriver,
  numberFromQuintInt,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
  Hp,
  abilityModifier,
  attackBonus,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  fighterId,
  resolveBattleSubject,
  skeletonCreatureInit,
  skeletonId,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  battleId,
  battleTablePositionId,
  characterId,
  discoverBattleActCandidates,
  initiativeScore,
  snapshotBattle,
  startBattle,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";

// Production path: Spiritual Weapon is admitted through the spell support
// profile selected by `spellSlotInvocationRef`; cast and repeat Bonus Action
// spell acts are discovered with `discoverBattleActs` from `./index.ts`;
// target, force-position, attack-roll, and damage holes are submitted through
// `resolveBattleSubject`; turn advancement uses the production end-turn runtime
// command; the resulting `BattleState` mutation is observed with
// `snapshotBattle`.

type SpiritualWeaponMbtHole =
  | "TargetChoice"
  | "SpiritualWeaponForcePosition"
  | "AttackRoll"
  | "SpellDamageRoll";
type SpiritualWeaponMbtLastResult =
  | "init"
  | "needsHoles"
  | "resolved"
  | "invalid";
type SpiritualWeaponMbtLastInvalidReason =
  | ""
  | "invalidFill"
  | "staleSubject"
  | "wrongActor";

type SpiritualWeaponMbtProjection = {
  readonly targetHp: number;
  readonly bonusActionAvailable: boolean;
  readonly casterConcentrating: boolean;
  readonly forcePositionId: number;
  readonly holes: readonly SpiritualWeaponMbtHole[];
  readonly lastResult: SpiritualWeaponMbtLastResult;
  readonly lastInvalidReason: SpiritualWeaponMbtLastInvalidReason;
};

const spatialMeleeSpellAttackProxyUnit =
  unitLibrary.requireUnit("spiritual_weapon");
if (spatialMeleeSpellAttackProxyUnit.kind !== "spell") {
  throw new Error(
    "Expected Spiritual Weapon content to decode as a spell Unit.",
  );
}
const spatialMeleeSpellAttackProxySpell = spatialMeleeSpellAttackProxyUnit;

const spatialMeleeSpellAttackProxyDriverSchema = {
  init: {},
  doFillCastTargetAndForce: {},
  doFillCastForceWithoutAttack: {},
  doMoveForceWithoutAttack: {},
  doFillCastAttackHit: {},
  doFillCastDamageLow: {},
  doAdvanceToLaterCasterTurn: {},
  doFillRepeatTargetAndForce: {},
  doFillRepeatAttackHit: {},
  doFillRepeatDamageLow: {},
  step: {},
} as const;

function createSpiritualWeaponDriver() {
  return defineDriver(spatialMeleeSpellAttackProxyDriverSchema, () => {
    let state = spatialMeleeSpellAttackProxyBattle();
    let subjectStartState = state;
    let subject: BattleSubject = spatialMeleeSpellAttackProxyCastSubject(state);
    let fills: readonly BattleFill[] = [];
    let holes: readonly BattleHole[] = discoverSpiritualWeaponHoles(
      state,
      "spatialMeleeSpellAttackProxy",
    );
    let lastResult: SpiritualWeaponMbtProjection["lastResult"] = "init";
    let lastInvalidReason: SpiritualWeaponMbtProjection["lastInvalidReason"] =
      "";

    function reset(): void {
      state = spatialMeleeSpellAttackProxyBattle();
      subjectStartState = state;
      subject = spatialMeleeSpellAttackProxyCastSubject(state);
      fills = [];
      holes = discoverSpiritualWeaponHoles(
        state,
        "spatialMeleeSpellAttackProxy",
      );
      lastResult = "init";
      lastInvalidReason = "";
    }

    function recordResult(result: BattleResolutionResult): void {
      lastResult = result.tag;
      if (result.tag === "resolved") {
        state = result.state;
        holes = [];
        lastInvalidReason = "";
        return;
      }
      if (result.tag === "needsHoles") {
        state = result.state;
        holes = battleResolutionHolesForTest(result);
        lastInvalidReason = "";
        return;
      }
      lastInvalidReason = spatialMeleeSpellAttackProxyMbtInvalidReason(
        result.reason,
      );
    }

    function submit(nextFills: readonly BattleFill[]): void {
      fills = fillsWithSpiritualWeaponSpellCastReactionFacts(holes, nextFills);
      recordResult(
        resolveBattleSubject({ state: subjectStartState, subject, fills }),
      );
    }

    function fillTargetAndForce(positionId: number): void {
      const target = requireSpiritualWeaponHole(holes, "targetChoice");
      const forcePosition = requireSpiritualWeaponHole(
        holes,
        "spatialMeleeSpellAttackProxyPosition",
      );
      submit([
        spatialMeleeSpellAttackProxyPositionFill(forcePosition, positionId),
        spatialMeleeSpellAttackProxyTargetFill(target, positionId),
      ]);
    }

    function placeForceWithoutAttack(positionId: number): void {
      submit([
        spatialMeleeSpellAttackProxyPositionFill(
          requireSpiritualWeaponHole(
            holes,
            "spatialMeleeSpellAttackProxyPosition",
          ),
          positionId,
        ),
        {
          kind: "notTaken",
          holeId: requireSpiritualWeaponHole(holes, "targetChoice").holeId,
        },
      ]);
    }

    function startRepeat(): void {
      subject = spatialMeleeSpellAttackProxyRepeatSubject(state);
      subjectStartState = state;
      holes = discoverSpiritualWeaponHoles(
        state,
        "spatialMeleeSpellAttackProxy",
      );
      fills = [];
    }

    return {
      init: reset,
      doFillCastTargetAndForce: () => fillTargetAndForce(1),
      doFillCastForceWithoutAttack: () => placeForceWithoutAttack(1),
      doMoveForceWithoutAttack: () => {
        startRepeat();
        placeForceWithoutAttack(2);
      },
      doFillCastAttackHit: () => {
        const attackRoll = requireSpiritualWeaponHole(holes, "attackRoll");
        submit([
          ...fills,
          attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        ]);
      },
      doFillCastDamageLow: () => {
        const damage = requireSpiritualWeaponHole(holes, "rolledDice");
        submit([...fills, damageRollFillWithGroups(damage, [[2]])]);
      },
      doAdvanceToLaterCasterTurn: () => {
        fills = [];
        subject = endTurnSubjectFor(fighterId);
        const targetTurn = resolveBattleSubject({ state, subject, fills });
        if (targetTurn.tag !== "resolved") {
          recordResult(targetTurn);
          return;
        }
        subject = endTurnSubjectFor(skeletonId);
        recordResult(
          resolveBattleSubject({ state: targetTurn.state, subject, fills }),
        );
        subjectStartState = state;
      },
      doFillRepeatTargetAndForce: () => {
        startRepeat();
        fillTargetAndForce(2);
      },
      doFillRepeatAttackHit: () => {
        const attackRoll = requireSpiritualWeaponHole(holes, "attackRoll");
        submit([
          ...fills,
          attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        ]);
      },
      doFillRepeatDamageLow: () => {
        const damage = requireSpiritualWeaponHole(holes, "rolledDice");
        submit([...fills, damageRollFillWithGroups(damage, [[2]])]);
      },
      step: () => {},
      getState: () =>
        projectSpiritualWeaponMbtState({
          state,
          holes,
          lastResult,
          lastInvalidReason,
        }),
    };
  });
}

const spatialMeleeSpellAttackProxyStateCheck = stateCheck(
  normalizeSpiritualWeaponQuintState,
  (spec: SpiritualWeaponMbtProjection, impl: SpiritualWeaponMbtProjection) => {
    expect(impl).toEqual(spec);
    return true;
  },
);

describe("Spiritual Weapon MBT parity", () => {
  it(
    "replays force placement and movement, with an attack and without one",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-spiritual-weapon.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSpiritualWeaponDriver(),
        maxSteps: 6,
        stateCheck: spatialMeleeSpellAttackProxyStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeSpiritualWeaponQuintState(
  raw: unknown,
): SpiritualWeaponMbtProjection {
  const state = quintStateRecord(raw);
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "qProtocol",
    noInvalidReason: "",
    decodeHole: spatialMeleeSpellAttackProxyHoleName,
    compareHoles: (left, right) => left.localeCompare(right),
  });

  return {
    targetHp: numberFromQuintInt(state["qTargetHp"], "qTargetHp"),
    bonusActionAvailable: booleanField(state, "qBonusActionAvailable"),
    casterConcentrating: booleanField(state, "qCasterConcentrating"),
    forcePositionId: numberFromQuintInt(
      state["qForcePositionId"],
      "qForcePositionId",
    ),
    holes: protocol.holes,
    lastResult: spatialMeleeSpellAttackProxyMbtLastResult(protocol.lastResult),
    lastInvalidReason: spatialMeleeSpellAttackProxyMbtLastInvalidReason(
      protocol.lastInvalidReason,
    ),
  };
}

function projectSpiritualWeaponMbtState(input: {
  readonly state: BattleState;
  readonly holes: readonly BattleHole[];
  readonly lastResult: SpiritualWeaponMbtProjection["lastResult"];
  readonly lastInvalidReason: SpiritualWeaponMbtProjection["lastInvalidReason"];
}): SpiritualWeaponMbtProjection {
  const snapshot = snapshotBattle(input.state);
  const caster = snapshot.combatants.find(
    (combatant) => combatant.combatantId === fighterId,
  );
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === skeletonId,
  );
  if (caster === undefined || target === undefined) {
    throw new Error("Expected Spiritual Weapon MBT combatants.");
  }
  return {
    targetHp: target.hp,
    bonusActionAvailable: snapshot.turn.bonusActionQuotaAvailable,
    casterConcentrating: caster.concentrating,
    forcePositionId: spatialMeleeSpellAttackProxyPositionId(input.state),
    holes: projectSpiritualWeaponHoles(input.holes),
    lastResult: input.lastResult,
    lastInvalidReason: input.lastInvalidReason,
  };
}

function spatialMeleeSpellAttackProxyBattle(): BattleState {
  return startBattleRight({
    battleId: battleId("battle-runtime-mbt-spiritual-weapon"),
    combatants: [
      spatialMeleeSpellAttackProxyCasterCreatureInit({ initiative: 20 }),
      skeletonCreatureInit({ initiative: 10 }),
    ],
  });
}

function spatialMeleeSpellAttackProxyCasterCreatureInit(input: {
  readonly initiative: number;
}): BattleCreatureInit {
  return {
    combatantId: fighterId,
    displayName: "Spiritual Weapon Caster",
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId("spiritual-weapon-caster-character"),
      characterUnitRefs: [],
      classLevels: [{ className: "fighter", level: 3 }],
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
      unarmedStrike: baseUnarmedStrike(),
      spellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "fighter",
          abilityModifier: 3,
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [spatialMeleeSpellAttackProxySpell],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    },
  };
}

function spatialMeleeSpellAttackProxyCastSubject(
  state: BattleState,
): Extract<BattleSubject, { readonly tag: "bonusActionSpell" }> {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "bonusActionSpell" &&
      candidate.subject.actorId === fighterId,
  );
  if (act?.subject.tag !== "bonusActionSpell") {
    throw new Error("Expected Spiritual Weapon cast act.");
  }
  return act.subject;
}

function spatialMeleeSpellAttackProxyRepeatSubject(
  state: BattleState,
): Extract<BattleSubject, { readonly tag: "bonusActionSpell" }> {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "bonusActionSpell" &&
      candidate.subject.actorId === fighterId,
  );
  if (act === undefined || act.subject.tag !== "bonusActionSpell") {
    throw new Error("Expected Spiritual Weapon repeat act.");
  }
  return act.subject;
}

function discoverSpiritualWeaponHoles(
  state: BattleState,
  procedure: "spatialMeleeSpellAttackProxy" | "spatialMeleeSpellAttackProxy",
): readonly BattleHole[] {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "bonusActionSpell" &&
      candidate.subject.actorId === fighterId,
  );
  if (act === undefined) {
    throw new Error(`Expected Spiritual Weapon ${procedure} act.`);
  }

  return act.initialHoles;
}

function endTurnSubjectFor(
  actorId: CombatantId,
): Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "endTurn" }
> {
  return { tag: "runtimeCommand", actorId, command: "endTurn" };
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

function baseUnarmedStrike(): Extract<
  CharacterBattleCreatureInit,
  { readonly kind: "character" }
>["unarmedStrike"] {
  return {
    kind: "unarmedStrike",
    effect: {
      kind: "damage",
      damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
    },
    attackAbility: "str",
    attackAbilityModifier: abilityModifier(3),
    attackBonus: attackBonus(5),
    damageAbilityModifier: abilityModifier(3),
  };
}

function requireSpiritualWeaponHole(
  holes: readonly BattleHole[],
  kind: "attackRoll",
): Extract<BattleHole, { readonly kind: "attackRoll" }>;
function requireSpiritualWeaponHole(
  holes: readonly BattleHole[],
  kind: "rolledDice",
): Extract<BattleHole, { readonly kind: "rolledDice" }>;
function requireSpiritualWeaponHole(
  holes: readonly BattleHole[],
  kind: "spatialMeleeSpellAttackProxyPosition",
): Extract<
  BattleHole,
  { readonly kind: "spatialMeleeSpellAttackProxyPosition" }
>;
function requireSpiritualWeaponHole(
  holes: readonly BattleHole[],
  kind: "targetChoice",
): Extract<BattleHole, { readonly kind: "targetChoice" }>;
function requireSpiritualWeaponHole(
  holes: readonly BattleHole[],
  kind:
    | "attackRoll"
    | "rolledDice"
    | "spatialMeleeSpellAttackProxyPosition"
    | "targetChoice",
): BattleHole {
  const hole = holes.find((candidate) => candidate.kind === kind);
  if (hole == null) {
    throw new Error(`Expected ${kind} hole.`);
  }

  return hole;
}

function fillsWithSpiritualWeaponSpellCastReactionFacts(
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

function spatialMeleeSpellAttackProxyTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  forcePositionId: number,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const positionId = battleTablePositionId(String(forcePositionId));
  if (hole.procedureRef === undefined) {
    throw new Error("Expected the spell that the target hole asks for.");
  }
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: skeletonId,
    spatialFacts: [
      {
        kind: "spatialMeleeSpellAttackProxyTargetWithinReach",
        casterId: fighterId,
        targetId: skeletonId,
        sourceProcedureRef: hole.procedureRef,
        forcePositionId: positionId,
        reachFeet: movementFeet(5),
      },
    ],
  };
}

function spatialMeleeSpellAttackProxyPositionFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "spatialMeleeSpellAttackProxyPosition" }
  >,
  positionId: number,
): Extract<
  BattleFill,
  { readonly kind: "spatialMeleeSpellAttackProxyPosition" }
> {
  const forcePositionId = battleTablePositionId(String(positionId));
  return {
    kind: "spatialMeleeSpellAttackProxyPosition",
    holeId: hole.holeId,
    value:
      hole.mode === "cast"
        ? {
            mode: "cast",
            positionId: forcePositionId,
            distanceFromCasterFeet: movementFeet(60),
          }
        : {
            mode: "reposition",
            positionId: forcePositionId,
            moveDistanceFeet: movementFeet(20),
          },
  };
}

function spatialMeleeSpellAttackProxyPositionId(state: BattleState): number {
  const caster = state.combatants.get(fighterId);
  const effect = caster?.activeEffects.find(
    (candidate) => candidate.kind === "spatialMeleeSpellAttackProxy",
  );
  if (effect === undefined || effect.kind !== "spatialMeleeSpellAttackProxy") {
    return 0;
  }
  return Number(effect.forcePositionId);
}

function spatialMeleeSpellAttackProxyMbtInvalidReason(
  reason: Extract<
    BattleResolutionResult,
    { readonly tag: "invalid" }
  >["reason"],
): SpiritualWeaponMbtProjection["lastInvalidReason"] {
  if (
    reason === "invalidFill" ||
    reason === "staleSubject" ||
    reason === "wrongActor"
  ) {
    return reason;
  }

  throw new Error(`Unexpected Spiritual Weapon invalid reason: ${reason}`);
}

function projectSpiritualWeaponHoles(
  holes: readonly BattleHole[],
): readonly SpiritualWeaponMbtHole[] {
  return holes.flatMap(projectSpiritualWeaponHole).sort();
}

function projectSpiritualWeaponHole(
  hole: BattleHole,
): readonly SpiritualWeaponMbtHole[] {
  if (hole.kind === "targetSpatialFacts") {
    return [];
  }
  if (hole.kind === "targetChoice") {
    return ["TargetChoice"];
  }
  if (hole.kind === "spatialMeleeSpellAttackProxyPosition") {
    return ["SpiritualWeaponForcePosition"];
  }
  if (hole.kind === "attackRoll") {
    return ["AttackRoll"];
  }
  if (hole.kind === "rolledDice") {
    return ["SpellDamageRoll"];
  }

  throw new Error(`Unexpected Spiritual Weapon MBT hole: ${hole.kind}`);
}

function spatialMeleeSpellAttackProxyHoleName(
  raw: unknown,
): SpiritualWeaponMbtHole {
  const tag = quintVariantTag(raw);
  if (
    tag === "TargetChoice" ||
    tag === "SpiritualWeaponForcePosition" ||
    tag === "AttackRoll" ||
    tag === "SpellDamageRoll"
  ) {
    return tag;
  }

  throw new Error(`Unknown Spiritual Weapon Quint hole variant: ${tag}`);
}

function spatialMeleeSpellAttackProxyMbtLastResult(
  raw: unknown,
): SpiritualWeaponMbtLastResult {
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

function spatialMeleeSpellAttackProxyMbtLastInvalidReason(
  raw: unknown,
): SpiritualWeaponMbtLastInvalidReason {
  if (
    raw === "" ||
    raw === "invalidFill" ||
    raw === "staleSubject" ||
    raw === "wrongActor"
  ) {
    return raw;
  }

  throw new Error(`Unknown Quint invalid reason: ${String(raw)}.`);
}
