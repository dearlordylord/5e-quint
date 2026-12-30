// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.druid-wild-shape-known-form
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MWILD-10-WILD-SHAPE-SELECTED-IDENTITY-AUDIT druid_wild_shape
// UNIT-IDENTITY-REPLAY: L3MWILD-10-WILD-SHAPE-SELECTED-IDENTITY-AUDIT druid_wild_shape doAssumeRidingHorse doReuseAsCat doDismissForm doIncapacitatedReversion doDeathReversion
import { describe, expect, it } from "vitest";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { discoverBattleActs } from "./index.ts";
import {
  catId,
  initialRuntimeState,
  assumeRidingHorse,
  reuseAsCat,
  dismissForm,
  beginNextTurnWithRoute,
  applyIncapacitatedReversion,
  applyDeathReversion,
  resolveIncapacitatedReversionWithRoute,
  resolveDeathReversionWithRoute,
  isDruidWildShapeAvailableAct,
  wildShapeAct,
  druidWildShapeFormProjection,
  routeSubjects,
} from "./druid-wild-shape-form-lifecycle.test-support.ts";

// Both combatants end their turns through the engine.
function nextTurn(state: ReturnType<typeof initialRuntimeState>) {
  return beginNextTurnWithRoute(state).state;
}

// .references/srd-5.2.1/classes.md, "Level 2: Wild Shape". Each action starts
// from a fresh battle and plays the steps it needs.
const druidWildShapeSelectedIdentityActions = {
  doAssumeRidingHorse: () => assumeRidingHorse(initialRuntimeState()),
  doReuseAsCat: () =>
    reuseAsCat(nextTurn(assumeRidingHorse(initialRuntimeState()))),
  doDismissForm: () =>
    dismissForm(nextTurn(assumeRidingHorse(initialRuntimeState()))),
  doIncapacitatedReversion: () =>
    applyIncapacitatedReversion(assumeRidingHorse(initialRuntimeState())),
  doDeathReversion: () =>
    applyDeathReversion(assumeRidingHorse(initialRuntimeState())),
} as const satisfies Record<`do${string}`, () => unknown>;

// The projection's last result is a label set by the test support, so the table
// leaves it out.
function engineFacts({
  lastResult: _lastResult,
  ...facts
}: ReturnType<typeof druidWildShapeFormProjection>) {
  return facts;
}

const selectedUnitIdentityReplays = [
  {
    taskId: "L3MWILD-10-WILD-SHAPE-SELECTED-IDENTITY-AUDIT",
    unitId: "druid_wild_shape",
    actions: [
      "doAssumeRidingHorse",
      "doReuseAsCat",
      "doDismissForm",
      "doIncapacitatedReversion",
      "doDeathReversion",
    ],
    sequences: [
      {
        name: "doAssumeRidingHorse",
        actions: ["doAssumeRidingHorse"],
        expected: {
          activeForm: "ridingHorse",
          bonusActionAvailable: false,
          usesRemaining: 1,
          tempHp: 2,
          armorClass: 11,
          creatureSize: "large",
          speedFeet: 60,
          shoveDc: 13,
          spellAvailable: false,
          activeFormEffectCount: 1,
          mergedEquipmentCount: 2,
          druidAlive: true,
        },
      },
      {
        name: "doReuseAsCat",
        actions: ["doReuseAsCat"],
        expected: {
          activeForm: "cat",
          bonusActionAvailable: false,
          usesRemaining: 0,
          tempHp: 2,
          armorClass: 12,
          creatureSize: "tiny",
          speedFeet: 40,
          shoveDc: 6,
          spellAvailable: false,
          activeFormEffectCount: 1,
          mergedEquipmentCount: 2,
          druidAlive: true,
        },
      },
      {
        name: "doDismissForm",
        actions: ["doDismissForm"],
        expected: {
          activeForm: "trueForm",
          bonusActionAvailable: false,
          usesRemaining: 1,
          tempHp: 2,
          armorClass: 16,
          creatureSize: "medium",
          speedFeet: 30,
          shoveDc: 13,
          spellAvailable: true,
          activeFormEffectCount: 0,
          mergedEquipmentCount: 0,
          druidAlive: true,
        },
      },
      {
        name: "doIncapacitatedReversion",
        actions: ["doIncapacitatedReversion"],
        expected: {
          activeForm: "trueForm",
          bonusActionAvailable: true,
          usesRemaining: 1,
          tempHp: 2,
          armorClass: 16,
          creatureSize: "medium",
          speedFeet: 0,
          shoveDc: 13,
          spellAvailable: false,
          activeFormEffectCount: 0,
          mergedEquipmentCount: 0,
          druidAlive: true,
        },
      },
      {
        name: "doDeathReversion",
        actions: ["doDeathReversion"],
        expected: {
          activeForm: "trueForm",
          bonusActionAvailable: true,
          usesRemaining: 1,
          tempHp: 0,
          armorClass: 16,
          creatureSize: "medium",
          speedFeet: 30,
          shoveDc: 13,
          spellAvailable: false,
          activeFormEffectCount: 0,
          mergedEquipmentCount: 0,
          druidAlive: false,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<{
  readonly taskId: string;
  readonly unitId: "druid_wild_shape";
  readonly actions: readonly (keyof typeof druidWildShapeSelectedIdentityActions)[];
  readonly sequences: readonly {
    readonly name: string;
    readonly actions: readonly (keyof typeof druidWildShapeSelectedIdentityActions)[];
    readonly expected: ReturnType<typeof engineFacts>;
  }[];
}>;

describe("Druid Wild Shape form lifecycle", () => {
  it("replays selected Unit identities deterministically", () => {
    expect(
      engineFacts(druidWildShapeFormProjection(initialRuntimeState())),
      "initial projection",
    ).toEqual({
      activeForm: "trueForm",
      bonusActionAvailable: true,
      usesRemaining: 2,
      tempHp: 0,
      armorClass: 16,
      creatureSize: "medium",
      speedFeet: 30,
      shoveDc: 13,
      spellAvailable: true,
      activeFormEffectCount: 0,
      mergedEquipmentCount: 0,
      druidAlive: true,
    });

    for (const replay of selectedUnitIdentityReplays) {
      const replayed = new Set<string>();
      for (const sequence of replay.sequences) {
        for (const actionName of sequence.actions) {
          replayed.add(actionName);
          expect(
            engineFacts(
              druidWildShapeFormProjection(
                druidWildShapeSelectedIdentityActions[actionName](),
              ),
            ),
            `${replay.unitId}:${sequence.name}`,
          ).toEqual(sequence.expected);
        }
      }
      expect(replayed).toEqual(new Set(replay.actions));
    }
  });

  it("gives back the Bonus Action on the next turn and keeps the form", () => {
    expect(
      engineFacts(
        druidWildShapeFormProjection(
          nextTurn(assumeRidingHorse(initialRuntimeState())),
        ),
      ),
    ).toEqual({
      activeForm: "ridingHorse",
      bonusActionAvailable: true,
      usesRemaining: 1,
      tempHp: 2,
      armorClass: 11,
      creatureSize: "large",
      speedFeet: 60,
      shoveDc: 13,
      spellAvailable: false,
      activeFormEffectCount: 1,
      mergedEquipmentCount: 2,
      druidAlive: true,
    });
  });
});

describe("Druid Wild Shape form lifecycle rules", () => {
  it("spends a use, grants Temporary Hit Points, projects Beast statistics, and blocks spellcasting", () => {
    const assumed = assumeRidingHorse(initialRuntimeState());

    expect(druidWildShapeFormProjection(assumed)).toMatchObject({
      activeForm: "ridingHorse",
      bonusActionAvailable: false,
      usesRemaining: 1,
      tempHp: 2,
      armorClass: 11,
      creatureSize: "large",
      speedFeet: 60,
      shoveDc: 13,
      spellAvailable: false,
      activeFormEffectCount: 1,
      mergedEquipmentCount: 2,
      druidAlive: true,
    });
  });

  it("reuses Wild Shape to replace the active form and keeps one active form effect", () => {
    const reused = reuseAsCat(
      nextTurn(assumeRidingHorse(initialRuntimeState())),
    );

    expect(druidWildShapeFormProjection(reused)).toMatchObject({
      activeForm: "cat",
      bonusActionAvailable: false,
      usesRemaining: 0,
      tempHp: 2,
      armorClass: 12,
      creatureSize: "tiny",
      speedFeet: 40,
      shoveDc: 6,
      spellAvailable: false,
      activeFormEffectCount: 1,
      mergedEquipmentCount: 2,
    });
  });

  it("refuses a third use before a rest", () => {
    // classes.md, "Level 2: Wild Shape": "You can use Wild Shape twice."
    // The specs stop at two uses, so no trace tries the third.
    const secondUse = nextTurn(assumeRidingHorse(initialRuntimeState()));
    const { subject } = wildShapeAct(secondUse.battle, {
      action: "assumeForm",
      formStatBlockId: catId,
    });
    const spent = nextTurn(reuseAsCat(secondUse));

    expect(
      discoverBattleActs(spent.battle).filter(
        (act) =>
          isDruidWildShapeAvailableAct(act) &&
          act.subject.action === "assumeForm",
      ),
    ).toEqual([]);
    expect(
      resolveBattleSubject({ state: spent.battle.state, subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  it("reverts from supported ending conditions", () => {
    const active = assumeRidingHorse(initialRuntimeState());
    const dismissed = dismissForm(nextTurn(active));
    const incapacitatedReplay = resolveIncapacitatedReversionWithRoute(active);
    const deathReplay = resolveDeathReversionWithRoute(active);
    const incapacitated = incapacitatedReplay.state;
    const dead = deathReplay.state;

    expect(druidWildShapeFormProjection(dismissed)).toMatchObject({
      activeForm: "trueForm",
      bonusActionAvailable: false,
      usesRemaining: 1,
      tempHp: 2,
      spellAvailable: true,
      activeFormEffectCount: 0,
      mergedEquipmentCount: 0,
      druidAlive: true,
    });
    expect(druidWildShapeFormProjection(incapacitated)).toMatchObject({
      activeForm: "trueForm",
      bonusActionAvailable: true,
      tempHp: 2,
      speedFeet: 0,
      shoveDc: 13,
      spellAvailable: false,
      activeFormEffectCount: 0,
      mergedEquipmentCount: 0,
      druidAlive: true,
    });
    expect(druidWildShapeFormProjection(dead)).toMatchObject({
      activeForm: "trueForm",
      bonusActionAvailable: true,
      tempHp: 0,
      speedFeet: 30,
      shoveDc: 13,
      spellAvailable: false,
      activeFormEffectCount: 0,
      mergedEquipmentCount: 0,
      druidAlive: false,
    });
    expect(routeSubjects(incapacitatedReplay.terminalRouteEvents)).toEqual(
      expect.arrayContaining(["saveGatedSpell", "activeFormLifecycle"]),
    );
    expect(routeSubjects(deathReplay.terminalRouteEvents)).toEqual(
      expect.arrayContaining(["spellAttackProcedure", "activeFormLifecycle"]),
    );
  });
});
