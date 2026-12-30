import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  defineDriver,
  stateCheck,
  numberFromQuintInt,
  quintStateRecord,
  quintRecordField,
  booleanField,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

import { movementFeet, proficiencyBonus } from "@dnd/shared/types";
import { afterEach, expect, test, vi } from "vitest";
import * as chained from "./battle-reducer/spells-resolve-chained.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleResolutionHolesForTest,
  battleProcedureExecutionRefForSpellHoleForTest,
  combatantId,
  damageRollFillWithGroups,
  testCharacterD20Statistics,
} from "./battle-runtime.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  attackRollFill,
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  chromaticOrbUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import type {
  BattleFill,
  BattleResolutionResult,
} from "./battle-state-execution.ts";

// SRD spells.md:977-981 gives Orb its own 3d8 and duplicate-face leap.
// SRD spells.md:1270 gives Elementals an independent extra 2d8 on a hit in the Emanation.
// With both sources Cold, [1,2,3]+[1,4] and [1,1,4]+[2,3] each deal 11;
// only the latter has a pair on Orb. No reductions, critical hits or Reactions.
afterEach(() => vi.restoreAllMocks());

function hit(groups: readonly (readonly number[])[]) {
  const route = vi.spyOn(chained, "resolveChainedSpellAttackDamageAct");
  const session = spellBattle({
    casterClassLevels: [{ className: "wizard", level: 7 }],
    casterProficiencyBonus: proficiencyBonus(3),
    casterD20Statistics: testCharacterD20Statistics({ int: 16 }),
    preparedSpells: [
      spellRecord("conjure_minor_elementals"),
      spellRecord(chromaticOrbUnitId),
    ],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 4, count: 1 },
    ],
    targetHp: 60,
    targetMaxHp: 60,
    extraTargetIds: [combatantId("orb-elementals-next-target")],
    extraTargetHp: 60,
    extraTargetMaxHp: 60,
  });
  const elementals = spellAct({
    session,
    spellId: "conjure_minor_elementals",
    slotLevel: 4,
  });
  const cast = resolveBattleSubject({
    state: session.state,
    subject: elementals.subject,
    fills: [],
  });
  if (cast.tag !== "resolved") throw new Error(`Elementals cast: ${cast.tag}`);
  const aura = snapshotBattle(cast.state).emanationAuras.find(
    ({ originId }) => originId === spellCasterId,
  );
  expect(aura).toMatchObject({ radiusFeet: 15 });
  if (aura === undefined) throw new Error("Expected the cast's Emanation.");
  const membership = resolveBattleSubject({
    state: cast.state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(cast.state),
      command: "reportEmanationAuraMembers",
      originId: spellCasterId,
      auraRef: aura.auraRef,
      memberIds: [spellTargetId],
    },
    fills: [],
  });
  if (membership.tag !== "resolved")
    throw new Error("Emanation report refused.");
  let state = membership.state;
  do {
    const ended = endTurn({ state, actorId: currentActorId(state) });
    if (ended.tag !== "resolved") throw new Error(`End Turn: ${ended.tag}`);
    state = ended.state;
  } while (currentActorId(state) !== spellCasterId);
  expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
  expect(snapshotBattle(state).emanationAuras).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        auraRef: aura.auraRef,
        memberIds: [spellTargetId],
      }),
    ]),
  );
  const orb = spellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: chromaticOrbUnitId,
    slotLevel: 1,
  });
  const fills: BattleFill[] = [];
  const run = () =>
    resolveBattleSubject({ state, subject: orb.subject, fills });
  const chooseCold = (result: BattleResolutionResult) => {
    const choice = requireResultHole(result, "damageTypeChoice");
    fills.push({
      kind: "damageTypeChoice",
      holeId: choice.holeId,
      value: "cold",
    });
  };
  chooseCold(run());
  const target = spellTargetFill(
    requireResultHole(run(), "targetChoice"),
    chromaticOrbUnitId,
    spellCasterId,
    spellTargetId,
  );
  fills.push({
    ...target,
    spatialFacts: (target.spatialFacts ?? []).map((fact) =>
      fact.kind === "spellTarget"
        ? { ...fact, distanceFeet: movementFeet(10) }
        : fact,
    ),
  });
  let frontier = run();
  const answerExtraChoice = () => {
    if (
      frontier.tag === "needsHoles" &&
      battleResolutionHolesForTest(frontier).some(
        ({ kind }) => kind === "damageTypeChoice",
      )
    ) {
      chooseCold(frontier);
      frontier = run();
    }
  };
  answerExtraChoice();
  const attack = requireResultHole(frontier, "attackRoll");
  const natural = 12;
  fills.push(
    attackRollFill(attack, {
      naturalD20: natural,
      total: natural + Number(attack.attackBonus),
      rollMode: "normal",
    }),
  );
  frontier = run();
  answerExtraChoice();
  if (frontier.tag !== "needsHoles")
    throw new Error(`Expected the hit damage question: ${frontier.tag}`);
  const damage = requireResultHole(frontier, "rolledDice");
  expect(route).toHaveBeenCalled();
  expect(damage).toMatchObject({
    spellTargetDamageRiders: [
      expect.objectContaining({
        damage: { expr: { dice: 2, dieSize: 8 }, damageType: "cold" },
      }),
    ],
  });
  fills.push(damageRollFillWithGroups(damage, groups));
  return { run, fills, result: run() };
}

const nextId = combatantId("orb-elementals-next-target");
function projection(result: BattleResolutionResult) {
  if (result.tag !== "resolved" && result.tag !== "needsHoles")
    throw new Error(
      `Expected legal Orb result: ${result.tag}${"message" in result ? result.message : ""}`,
    );
  const holes =
    result.tag === "needsHoles" ? battleResolutionHolesForTest(result) : [];
  return {
    hp: Number(requireCombatant(result.state, spellTargetId).hp),
    nextHp: Number(requireCombatant(result.state, nextId).hp),
    leap: holes.some(
      (h) => h.kind === "targetChoice" && h.choices.includes(nextId),
    ),
    attack: holes.some((h) => h.kind === "attackRoll"),
    complete: result.tag === "resolved",
  };
}
const createDriver = () =>
  defineDriver(
    {
      init: {},
      doCrossSourcePair: {},
      doOwnPair: {},
      doSelectLeap: {},
      doFinishMiss: {},
    },
    () => {
      let current: ReturnType<typeof hit> | undefined;
      let observed = {
        hp: 60,
        nextHp: 60,
        leap: false,
        attack: false,
        complete: false,
      };
      return {
        init: () => {
          current = undefined;
          observed = {
            hp: 60,
            nextHp: 60,
            leap: false,
            attack: false,
            complete: false,
          };
        },
        doCrossSourcePair: () => {
          current = hit([
            [1, 2, 3],
            [1, 4],
          ]);
          observed = projection(current.result);
        },
        doOwnPair: () => {
          current = hit([
            [1, 1, 4],
            [2, 3],
          ]);
          observed = projection(current.result);
        },
        doSelectLeap: () => {
          if (!current) throw new Error("Expected accepted damage.");
          const hole = requireResultHole(current.result, "targetChoice");
          const target = spellTargetFill(
            hole,
            chromaticOrbUnitId,
            spellCasterId,
            nextId,
          );
          current.fills.push({
            ...target,
            spatialFacts: [
              ...(target.spatialFacts ?? []),
              {
                kind: "spellLeapTargetWithinRange",
                previousTargetId: spellTargetId,
                targetId: nextId,
                sourceProcedureRef:
                  battleProcedureExecutionRefForSpellHoleForTest(hole),
                rangeFeet: movementFeet(30),
              },
            ],
          });
          current.result = current.run();
          observed = projection(current.result);
        },
        doFinishMiss: () => {
          if (!current) throw new Error("Expected selected leap.");
          // The second target is outside Elementals, so this attack has no bonus choice.
          const hole = requireResultHole(current.result, "attackRoll");
          current.fills.push(
            attackRollFill(hole, {
              naturalD20: 2,
              total: 2 + Number(hole.attackBonus),
              rollMode: "normal",
            }),
          );
          current.result = current.run();
          observed = projection(current.result);
        },
        getState: () => observed,
      };
    },
  );
const check = stateCheck(
  (raw) => {
    const s = quintRecordField(quintStateRecord(raw), "s");
    return {
      hp: numberFromQuintInt(s["hp"], "hp"),
      nextHp: numberFromQuintInt(s["nextHp"], "nextHp"),
      leap: booleanField(s, "leap"),
      attack: booleanField(s, "attack"),
      complete: booleanField(s, "complete"),
    };
  },
  (expected, actual) => {
    console.info("G2 Quint / runtime", { expected, actual });
    expect(actual).toEqual(expected);
    return true;
  },
);

test(
  "G2 source-owned dice match independent Quint and allow the legal next attack",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-orb-elementals-sources.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createDriver(),
      stateCheck: check,
      maxSteps: 4,
      needsAllSteps: true,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
