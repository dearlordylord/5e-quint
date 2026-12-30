import { movementFeet, proficiencyBonus } from "@dnd/shared/types";
import { afterEach, expect, test, vi } from "vitest";
import * as chained from "./battle-reducer/spells-resolve-chained.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleResolutionHolesForTest,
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
// only the latter has a pair on Orb. First establish that the real pair is available.
afterEach(() => vi.restoreAllMocks());

test("G1 Orb requests the Elementals contribution after a legal maintained cast", () => {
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
  const caster = requireCombatant(frontier.state, spellCasterId);
  if (caster.origin.kind !== "character")
    throw new Error("Expected the caster.");
  expect(route).toHaveBeenCalled();
  console.info("G1 last legal step", {
    chainedResolverEntered: route.mock.calls.length > 0,
    concentration: caster.concentration,
    slots: caster.origin.spellcasting?.spellSlots,
    aura: snapshotBattle(state).emanationAuras,
    natural,
    bonus: Number(attack.attackBonus),
    total: natural + Number(attack.attackBonus),
    holes:
      frontier.tag === "needsHoles"
        ? battleResolutionHolesForTest(frontier)
        : [],
    targetHp: Number(requireCombatant(frontier.state, spellTargetId).hp),
  });
  if (
    "spellTargetDamageRiders" in damage &&
    (damage.spellTargetDamageRiders ?? []).length > 0
  ) {
    expect(damage).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({
          damage: { expr: { dice: 2, dieSize: 8 }, damageType: "cold" },
        }),
      ],
    });
    return;
  }
  // A separate bonus question would also be valid. Answer only Orb's offered dice.
  fills.push(damageRollFillWithGroups(damage, [[1, 2, 3]]));
  const afterOwnDamage = run();
  const afterState =
    afterOwnDamage.tag === "resolved" || afterOwnDamage.tag === "needsHoles"
      ? afterOwnDamage.state
      : state;
  console.info("G1 after answering only the offered Orb dice", {
    result: afterOwnDamage.tag,
    refusal:
      afterOwnDamage.tag === "invalid" ? afterOwnDamage.message : undefined,
    targetHp: Number(requireCombatant(afterState, spellTargetId).hp),
    concentration: requireCombatant(afterState, spellCasterId).concentration,
    nextHoles:
      afterOwnDamage.tag === "needsHoles"
        ? battleResolutionHolesForTest(afterOwnDamage)
        : [],
  });
  expect(
    requireCombatant(afterState, spellCasterId).concentration,
  ).not.toBeNull();
  expect(afterOwnDamage.tag).toBe("needsHoles");
  if (afterOwnDamage.tag !== "needsHoles")
    throw new Error("The active Elementals contribution was never requested.");
  expect(
    battleResolutionHolesForTest(afterOwnDamage).some(
      ({ kind }) => kind === "rolledDice" || kind === "damageTypeChoice",
    ),
  ).toBe(true);
});
