// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-aura-of-life-emanation-aura
//
// RAW: .references/srd-5.2.1/spells.md, "Aura of Life": "While in the aura,
// you and your allies have Resistance to Necrotic damage".
import {
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  resolveBattleRuntimeSubject,
  type BattleRuntimeResolutionResult,
} from "@dnd/battle-runtime/consumer-protocol";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  battleProcedureExecutionRefForHole,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveLegalFighterBuild,
  requireCombatant,
  requireHoleFromList,
  savingThrowOutcomeFill,
  spellSlotActForProcedure,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const clericId = combatantId("combatant:aura-of-life-cleric");
const fighterId = combatantId("combatant:aura-of-life-fighter");

// A level 7 Cleric, created through the SDK, with Aura of Life prepared in
// place of Bane.
function earnedClericBuild() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:aura-of-life-cleric",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_cleric"), 7),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Cleric creation: ${result.tag}`);
  const { build } = result;
  const [source, ...otherSources] = build.spellcasting?.sources ?? [];
  if (build.spellcasting === undefined || source === undefined)
    throw new Error("Expected the Cleric's spellcasting.");
  const sources: typeof build.spellcasting.sources = [
    {
      ...source,
      preparedSpells: source.preparedSpells.map((spell) =>
        spell === unitId("bane") ? unitId("aura_of_life") : spell,
      ),
    },
    ...otherSources,
  ];
  return { ...build, spellcasting: { ...build.spellcasting, sources } };
}

function auraOfLifeBattle(): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: "battle:aura-of-life",
    characters: [
      characterSheet({
        characterIdText: "character:aura-of-life-cleric",
        combatantId: clericId,
        build: earnedClericBuild(),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: "character:aura-of-life-fighter",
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
  fills: readonly BattleFill[],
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
    throw new Error("Expected the aura's member report.");
  return resolved(session, { ...act.subject, memberIds: [...memberIds] }, []);
}

function endTurn(
  session: BattleRuntimeSession,
  actorId: CombatantId,
): BattleRuntimeSession {
  return resolved(
    session,
    { tag: "runtimeCommand", command: "endTurn", actorId },
    [],
  );
}

// The Cleric's Inflict Wounds on the Fighter: a failed save and 10 Necrotic
// damage rolled.
function inflictWoundsOnFighter(session: BattleRuntimeSession) {
  const act = spellSlotActForProcedure(
    session,
    "inflict_wounds",
    1,
    "saveGatedDamage",
  );
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const targetFill: BattleFill = {
    kind: "targetChoice",
    holeId: target.holeId,
    value: fighterId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: clericId,
        targetId: fighterId,
        sourceProcedureRef: battleProcedureExecutionRefForHole(target),
        distanceFeet: movementFeet(5),
      },
    ],
  };
  const save = hole(
    resolveBattleRuntimeSubject({
      session,
      subject: act.subject,
      fills: [targetFill],
    }),
    "savingThrowOutcome",
  );
  const saveFill = savingThrowOutcomeFill(save, [
    { targetId: fighterId, succeeded: false, withoutRoll: true },
  ]);
  const damage = hole(
    resolveBattleRuntimeSubject({
      session,
      subject: act.subject,
      fills: [targetFill, saveFill],
    }),
    "rolledDice",
  );
  return resolved(session, act.subject, [
    targetFill,
    saveFill,
    damageRollFillWithGroups(damage, [[5, 5]]),
  ]);
}

test("a level 7 Cleric's Aura of Life halves the Necrotic damage a reported ally takes", () => {
  const session = auraOfLifeBattle();
  const act = spellSlotActForProcedure(
    session,
    "aura_of_life",
    4,
    "spellEmanationAura",
  );
  expect(act.initialHoles).toEqual([]);
  const cast = resolved(session, act.subject, []);
  const inside = withMembers(cast, [fighterId]);
  expect(snapshotBattle(inside.state).emanationAuras).toEqual([
    expect.objectContaining({ originId: clericId, memberIds: [fighterId] }),
  ]);

  const clericTurn = endTurn(endTurn(inside, clericId), fighterId);
  const hpBefore = Number(requireCombatant(clericTurn.state, fighterId).hp);
  const wounded = inflictWoundsOnFighter(clericTurn);
  expect(Number(requireCombatant(wounded.state, fighterId).hp)).toBe(
    hpBefore - 5,
  );
});
