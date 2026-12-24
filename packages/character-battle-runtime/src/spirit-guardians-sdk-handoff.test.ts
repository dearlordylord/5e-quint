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
  type BattleFill,
  type BattleRuntimeSession,
  type BattleSubject,
} from "@dnd/battle-runtime";
import {
  ordinaryMovementPath,
  resolveBattleRuntimeSubject,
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
  resolvedRuntimeSubject,
  runtimeResolutionHole,
  withEmanationAuraMembers,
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

test("a level 5 Cleric's Spirit Guardians damages a reported enemy as it enters and doubles what its movement costs", () => {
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
  const damageType = runtimeResolutionHole(
    resolveBattleRuntimeSubject({
      session,
      subject: act.subject,
      fills: [areaFill],
    }),
    "damageTypeChoice",
  );
  const cast = resolvedRuntimeSubject(session, act.subject, [
    areaFill,
    { kind: "damageTypeChoice", holeId: damageType.holeId, value: "radiant" },
  ]);
  const inside = withEmanationAuraMembers(cast, clericId, [fighterId]);
  expect(snapshotBattle(inside.state).emanationAuras).toEqual([
    expect.objectContaining({ originId: clericId, memberIds: [fighterId] }),
  ]);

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
  const save = runtimeResolutionHole(
    resolveBattleRuntimeSubject({ session: inside, subject, fills: [] }),
    "savingThrowOutcome",
  );
  const saveFill = savingThrowOutcomeFill(save, [
    { targetId: fighterId, succeeded: false, withoutRoll: true },
  ]);
  const damage = runtimeResolutionHole(
    resolveBattleRuntimeSubject({
      session: inside,
      subject,
      fills: [saveFill],
    }),
    "rolledDice",
  );
  const hpBefore = Number(requireCombatant(inside.state, fighterId).hp);
  const damaged = resolvedRuntimeSubject(inside, subject, [
    saveFill,
    damageRollFillWithGroups(damage, [[5, 5, 5]]),
  ]);
  expect(Number(requireCombatant(damaged.state, fighterId).hp)).toBe(
    hpBefore - 15,
  );

  const fighterTurn = resolvedRuntimeSubject(
    damaged,
    { tag: "runtimeCommand", command: "endTurn", actorId: clericId },
    [],
  );
  const move = discoverBattleActs(fighterTurn).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "move" &&
      subject.actorId === fighterId,
  );
  if (move === undefined) throw new Error("Expected the fighter's Move act.");
  const movement = requireHoleFromList(move.initialHoles, "movement");
  const moved = resolveBattleRuntimeSubject({
    session: fighterTurn,
    subject: move.subject,
    fills: [
      {
        kind: "movement",
        holeId: movement.holeId,
        value: {
          speedKind: "walk",
          path: ordinaryMovementPath(movementFeet(10)),
          provokedOpportunityAttacks: [],
        },
      },
    ],
  });
  if (moved.tag !== "resolved") throw new Error(JSON.stringify(moved));
  expect(moved.movements).toEqual([
    expect.objectContaining({ moverId: fighterId, movementCostFeet: 20 }),
  ]);
});

test("a wrong area or damage type is refused as it is given, while its question is open", () => {
  const session = spiritGuardiansBattle();
  const { subject } = spellSlotActForProcedure(
    session,
    "spirit_guardians",
    3,
    "persistentAreaSaveDamage",
  );
  const resolveWith = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject, fills });
  const areaHole = runtimeResolutionHole(resolveWith([]), "spellAreaChoice");
  const damageTypeHole = runtimeResolutionHole(
    resolveWith([]),
    "damageTypeChoice",
  );
  const area = (
    value: Extract<BattleFill, { readonly kind: "spellAreaChoice" }>["value"],
  ): BattleFill => ({
    kind: "spellAreaChoice",
    holeId: areaHole.holeId,
    value,
  });
  const damageType = (value: "fire" | "radiant"): BattleFill => ({
    kind: "damageTypeChoice",
    holeId: damageTypeHole.holeId,
    value,
  });

  expect(
    resolveWith([area({ kind: "selfEmanationArea", areaId })]),
  ).toMatchObject({
    tag: "invalid",
    message:
      "The spell's area is a casterDesignatedSelfEmanationArea: its areaId, and the unaffectedCreatureIds the caster designates.",
  });
  expect(
    resolveWith([
      area({
        kind: "casterDesignatedSelfEmanationArea",
        areaId,
        unaffectedCreatureIds: [combatantId("ogre one")],
      }),
    ]),
  ).toMatchObject({
    tag: "invalid",
    message:
      "Designate each unaffected creature once, among the battle's other creatures.",
  });
  expect(resolveWith([damageType("fire")])).toMatchObject({
    tag: "invalid",
    message: "The damage type must be one the spell offers.",
  });

  resolvedRuntimeSubject(session, subject, [
    damageType("radiant"),
    area({
      kind: "casterDesignatedSelfEmanationArea",
      areaId,
      unaffectedCreatureIds: [fighterId],
    }),
  ]);
});
