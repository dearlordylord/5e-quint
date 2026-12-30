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

import { movementFeet, proficiencyBonus, classLevel } from "@dnd/shared/types";
import { afterEach, expect, test, vi } from "vitest";
import * as chained from "./battle-reducer/spells-resolve-chained.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleResolutionHolesForTest,
  combatantId,
  damageRollFillWithGroups,
  testCharacterD20Statistics,
  characterBattleFeatureInitForTest,
  uncannyDodgeUnit,
  reactionModifierUnitRef,
  battleFrontierInterruptDecisionForState,
  reactionModifierChoice,
  resolveBattleInterrupt,
  interruptDecisionFill,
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

// SRD classes.md:7087 halves the attack's whole damage, rounded down.
// SRD spells.md:979 keeps the leap dependent only on Orb's dice.
// Same Cold hit: Orb [4,4,5] plus Elementals [2,3] = 18; Dodge gives 9,
// not separately rounded 8. Compare using Dodge with declining it.
afterEach(() => vi.restoreAllMocks());

function hit(useDodge: boolean) {
  const groups = [
    [4, 4, 5],
    [2, 3],
  ];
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
    targetClassLevels: [{ className: "rogue", level: 5 }],
    targetUnitFeatures: [
      characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
        { className: "rogue", level: classLevel(5) },
      ]),
    ],
    targetUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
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
    throw new Error("Expected visible Rogue's hit window.");
  const decision = battleFrontierInterruptDecisionForState(frontier.state);
  if (!decision)
    throw new Error("Uncanny Dodge must be offered to the seeing Rogue.");
  const choice = reactionModifierChoice(
    decision.choices,
    "rogue_uncanny_dodge",
    "attackDamageReduction",
  );
  expect(choice.responderId).toBe(spellTargetId);
  expect(
    requireCombatant(frontier.state, spellTargetId).reactionAvailable,
  ).toBe(true);
  console.info("H offered hit window", {
    useDodge,
    actor: currentActorId(frontier.state),
    choice,
  });
  frontier = resolveBattleInterrupt({
    state: frontier.state,
    fill: interruptDecisionFill(
      decision.decisionHole,
      useDodge
        ? {
            kind: "resolve",
            responderId: spellTargetId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef: choice.modifier.procedureRef,
              modifierKind: "attackDamageReduction",
              fills: [],
            },
          }
        : { kind: "decline", responderId: spellTargetId },
    ),
  });
  if (frontier.tag !== "needsHoles")
    throw new Error(`Expected damage after Dodge choice: ${frontier.tag}`);
  state = frontier.state;
  expect(requireCombatant(state, spellTargetId).reactionAvailable).toBe(
    !useDodge,
  );
  answerExtraChoice();
  if (frontier.tag !== "needsHoles")
    throw new Error("Expected the hit damage question.");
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
  const result = run();
  if (result.tag !== "needsHoles")
    throw new Error(
      `Expected Orb-pair leap: ${result.tag}${"message" in result ? result.message : ""}`,
    );
  const leap = requireResultHole(result, "targetChoice");
  expect(currentActorId(result.state)).toBe(spellCasterId);
  expect(leap.choices).toContain(combatantId("orb-elementals-next-target"));
  expect(leap.choices).not.toContain(spellTargetId);
  const observed = {
    hp: Number(requireCombatant(result.state, spellTargetId).hp),
    reaction: requireCombatant(result.state, spellTargetId).reactionAvailable,
    leap: true,
  };
  console.info("H after whole Cold damage", { useDodge, groups, observed });
  return observed;
}

const driver = defineDriver({ init: {}, doDecline: {}, doDodge: {} }, () => {
  let observed = { hp: 60, reaction: true, leap: false };
  return {
    init: () => {
      observed = { hp: 60, reaction: true, leap: false };
    },
    doDecline: () => {
      observed = hit(false);
    },
    doDodge: () => {
      observed = hit(true);
    },
    getState: () => observed,
  };
});
const check = stateCheck(
  (raw) => {
    const s = quintRecordField(quintStateRecord(raw), "s");
    return {
      hp: numberFromQuintInt(s["hp"], "hp"),
      reaction: booleanField(s, "reaction"),
      leap: booleanField(s, "leap"),
    };
  },
  (expected, actual) => {
    console.info("H Quint / runtime", { expected, actual });
    expect(actual).toEqual(expected);
    return true;
  },
);
test(
  "H whole attack damage and source-owned leap match Quint across Dodge choice",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-orb-elementals-dodge.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver,
      stateCheck: check,
      maxSteps: 2,
      needsAllSteps: true,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
