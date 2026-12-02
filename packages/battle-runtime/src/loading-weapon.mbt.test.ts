// KERNEL-COVERAGE: parity-witness BATTLE.EQUIPMENT.LOADING_WEAPON
import { expect, test } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  booleanField,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintField,
  quintStateRecord,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { attackActionOptionForSubject } from "./battle-reducer/attack-damage-apply.ts";
import { spendAttackActionForSubject } from "./battle-reducer/attack-resolution.ts";
import { resolveBattleSubject } from "./index.ts";
import {
  attackRollFills,
  attackSubjects,
  boltStock,
  crossbowBattle,
  crossbowSubject,
} from "./loading-weapon.test-support.ts";

const loadingDriverSchema = {
  init: {},
  doFirstMiss: {},
  doFirstPreventedBeforeRoll: {},
  doTrySameCrossbow: {},
  doUseUnarmedExtraAttack: {},
  doObserveFinishedAttack: {},
  step: {},
} as const;

type LoadingProjection = {
  readonly actionAvailable: boolean;
  readonly remainingAttacks: number;
  readonly bolts: number;
  readonly result: string;
};

function loadingDriver() {
  return defineDriver(loadingDriverSchema, () => {
    let state = crossbowBattle(2);
    let initialCrossbow = crossbowSubject(state);
    let result: LoadingProjection["result"] = "initial";

    function resolve(next: ReturnType<typeof resolveBattleSubject>) {
      result = next.tag;
      if (next.tag === "resolved") state = next.state;
    }

    return {
      init: () => {
        state = crossbowBattle(2);
        initialCrossbow = crossbowSubject(state);
        result = "initial";
      },
      doFirstMiss: () => {
        resolve(
          resolveBattleSubject({
            state,
            subject: initialCrossbow,
            fills: attackRollFills(state, initialCrossbow, false),
          }),
        );
      },
      doFirstPreventedBeforeRoll: () => {
        const attack = attackActionOptionForSubject(state, initialCrossbow);
        if (!attack) throw new Error("Expected an admitted Crossbow attack.");
        resolve(
          spendAttackActionForSubject(state, initialCrossbow, attack, {
            kind: "attackPreventedBeforeRoll",
          }),
        );
      },
      doTrySameCrossbow: () => {
        const offered = attackSubjects(state).some(
          (subject) =>
            subject.attackDamageType === "piercing" &&
            subject.weaponChange === undefined,
        );
        resolve(
          resolveBattleSubject({
            state,
            subject: initialCrossbow,
            fills: offered
              ? attackRollFills(state, initialCrossbow, false)
              : [],
          }),
        );
      },
      doUseUnarmedExtraAttack: () => {
        const unarmed = attackSubjects(state).find(
          (subject) => subject.attackDamageType === "bludgeoning",
        );
        if (!unarmed) throw new Error("Expected an Unarmed Strike.");
        resolve(
          resolveBattleSubject({
            state,
            subject: unarmed,
            fills: attackRollFills(state, unarmed, false),
          }),
        );
      },
      doObserveFinishedAttack: () => {},
      step: () => {},
      getState: (): LoadingProjection => {
        const actionResources = state.currentTurnResources.actionResources;
        const continuation = actionResources.find(
          (resource) => resource.source === "classFeatureExtraAttack",
        );
        return {
          actionAvailable: actionResources.some(
            (resource) => resource.source === "turn",
          ),
          remainingAttacks: continuation?.remainingAttacks ?? 0,
          bolts: Number(
            boltStock(state)?.find((stock) => stock.ammunition === "bolt")
              ?.remaining,
          ),
          result,
        };
      },
    };
  });
}

const loadingStateCheck = stateCheck(
  (raw: unknown): LoadingProjection => {
    const state = quintStateRecord(quintField(quintStateRecord(raw), "qState"));
    const result = quintField(state, "result");
    if (typeof result !== "string") throw new Error("Expected a result tag.");
    return {
      actionAvailable: booleanField(state, "actionAvailable"),
      remainingAttacks: numberFromQuintInt(
        quintField(state, "remainingAttacks"),
        "remainingAttacks",
      ),
      bolts: numberFromQuintInt(quintField(state, "bolts"), "bolts"),
      result,
    };
  },
  (spec: LoadingProjection, battle: LoadingProjection) => {
    expect(battle).toEqual(spec);
    return true;
  },
);

test(
  "Loading separates accepted fire from attack slots",
  async () => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-loading-weapon.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: loadingDriver(),
      backend: "typescript",
      seed: process.env["QUINT_SEED"],
      nTraces: mbtTraceCount(),
      maxSteps: focusedMbtMaxSteps(4),
      stateCheck: loadingStateCheck,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
