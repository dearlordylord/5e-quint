// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-spirit-guardians-moving-emanation
//
// RAW: .references/srd-5.2.1/spells.md, "Spirit Guardians": "Any other
// creature's Speed is halved in the Emanation, and whenever ... a creature
// enters the Emanation ..., the creature must make a Wisdom saving throw."
import {
  battleAreaId,
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  resolveBattleRuntimeSubject,
  type BattleRuntimeResolutionResult,
} from "@dnd/battle-runtime/consumer-protocol";
import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveClericBuild,
  levelFiveLegalFighterBuild,
  requireCombatant,
  requireHoleFromList,
  savingThrowOutcomeFill,
  spellSlotActForProcedure,
} from "./sdk-integration.test-support.ts";

const clericId = combatantId("combatant:spirit-guardians-cleric");
const fighterId = combatantId("combatant:spirit-guardians-fighter");
const areaId = battleAreaId("area:spirit-guardians");

function spiritGuardiansBattle(): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: "battle:spirit-guardians",
    characters: [
      characterSheet({
        characterIdText: "character:spirit-guardians-cleric",
        combatantId: clericId,
        build: levelFiveClericBuild({
          preparedSpells: [unitId("spirit_guardians")],
        }),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: "character:spirit-guardians-fighter",
        combatantId: fighterId,
        build: levelFiveLegalFighterBuild(),
        initiative: 10,
      }),
    ],
    monsters: [],
  });
}

function resolved(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  fills: Parameters<typeof resolveBattleRuntimeSubject>[0]["fills"],
): BattleRuntimeSession {
  const result = resolveBattleRuntimeSubject({ session, subject, fills });
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.session;
}

function hole<K extends BattleHole["kind"]>(
  result: BattleRuntimeResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles" || result.envelope.frontier.kind !== "holes")
    throw new Error(`Expected ${kind} Battle hole, got ${result.tag}.`);
  return requireHoleFromList(result.envelope.frontier.holes, kind);
}

function fighterSpeed(session: BattleRuntimeSession) {
  return snapshotBattle(session.state).combatants.find(
    (combatant) => combatant.combatantId === fighterId,
  )?.movement.speedFeet;
}

function withMembers(
  session: BattleRuntimeSession,
  memberIds: readonly CombatantId[],
): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "reportEmanationAuraMembers" &&
      candidate.subject.originId === clericId,
  );
  if (
    act?.subject.tag !== "runtimeCommand" ||
    act.subject.command !== "reportEmanationAuraMembers"
  )
    throw new Error("Expected the Emanation's member report.");
  return resolved(session, { ...act.subject, memberIds: [...memberIds] }, []);
}

test("a level 5 Cleric's Spirit Guardians halves a reported enemy's Speed and damages it as it enters", () => {
  const session = spiritGuardiansBattle();
  const act = spellSlotActForProcedure(
    session,
    "spirit_guardians",
    3,
    "persistentAreaSaveDamage",
  );
  const area = requireHoleFromList(act.initialHoles, "spellAreaChoice");
  const areaFill = {
    kind: "spellAreaChoice" as const,
    holeId: area.holeId,
    value: {
      kind: "casterDesignatedSelfEmanationArea" as const,
      areaId,
      unaffectedCreatureIds: [],
    },
  };
  const damageType = hole(
    resolveBattleRuntimeSubject({
      session,
      subject: act.subject,
      fills: [areaFill],
    }),
    "damageTypeChoice",
  );
  const cast = resolved(session, act.subject, [
    areaFill,
    { kind: "damageTypeChoice", holeId: damageType.holeId, value: "radiant" },
  ]);
  expect(fighterSpeed(cast)).toBe(movementFeet(30));
  const inside = withMembers(cast, [fighterId]);
  expect(fighterSpeed(inside)).toBe(movementFeet(15));

  const effect = requireCombatant(inside.state, clericId).activeEffects.find(
    (candidate) =>
      candidate.kind === "persistentAreaSaveDamage" &&
      candidate.lifecycle === "originAttached",
  );
  if (effect?.kind !== "persistentAreaSaveDamage")
    throw new Error("Expected Spirit Guardians.");
  const subject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: {
      kind: "firstEntryOnTurn",
      areaId,
      effectRef: effect.effectRef,
    },
  };
  const save = hole(
    resolveBattleRuntimeSubject({ session: inside, subject, fills: [] }),
    "savingThrowOutcome",
  );
  const saveFill = savingThrowOutcomeFill(save, [
    { targetId: fighterId, succeeded: false, withoutRoll: true },
  ]);
  const damage = hole(
    resolveBattleRuntimeSubject({
      session: inside,
      subject,
      fills: [saveFill],
    }),
    "rolledDice",
  );
  const hpBefore = Number(requireCombatant(inside.state, fighterId).hp);
  const damaged = resolved(inside, subject, [
    saveFill,
    damageRollFillWithGroups(damage, [[5, 5, 5]]),
  ]);
  expect(Number(requireCombatant(damaged.state, fighterId).hp)).toBe(
    hpBefore - 15,
  );
});
