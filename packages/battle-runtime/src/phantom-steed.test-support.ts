// Battles in which a caster brings the steed of Phantom Steed, whose casting
// takes ten turns.
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import { d20Roll } from "@dnd/shared/types";
import {
  catalogStatBlock,
  readyToComplete,
} from "./animate-dead.test-support.ts";
import {
  answered as answeredPlay,
  askedHole,
  begun,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { transactionHoleForTest } from "./battle-runtime.test-support.ts";
import type { BattleRuntimeTransactionResult } from "./battle-runtime-transaction.ts";
import {
  answered,
  settled,
  type Placement,
} from "./find-steed.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { settledSession } from "./gaseous-form.test-support.ts";
import type { BattleRuntimeSession, CombatantId } from "./index.ts";
import { commanded, withCreature } from "./mounted-combat.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

export const phantomSteedUnitId = "phantom_steed";
export const phantomId = combatantId("phantom-steed");
/** The other creature in the battle: a foe, or an ally who rides. */
export const otherId = spellTargetId;

type BattleInput = Partial<Parameters<typeof spellBattle>[0]>;

/** The caster acts on 20 and the other creature on 10. */
export const phantomBattle = ({
  preparedSpells = [],
  ...input
}: BattleInput = {}): BattleRuntimeSession =>
  spellBattle({
    preparedSpells: [spellRecord(phantomSteedUnitId), ...preparedSpells],
    spellSlots: [{ spellLevel: 3, count: 3 }],
    casterSummonableStatBlocks: [catalogStatBlock("stat_block_riding_horse")],
    casterHp: 100,
    casterMaxHp: 100,
    targetHp: 100,
    targetMaxHp: 100,
    ...input,
  });

/** The last act of a casting that is ready, with its answer. */
export const appeared = (
  ready: BattleRuntimeSession,
  placement: Placement = {},
  rollsInitiative = true,
): BattleRuntimeTransactionResult =>
  answered(
    ready,
    spellAct({ session: ready, spellId: phantomSteedUnitId, slotLevel: 3 }),
    [
      (result) =>
        summonedCreaturePlacementFill(
          transactionHoleForTest(result, "summonedCreaturePlacement"),
          {
            combatantId: phantomId,
            ...(rollsInitiative ? { initiativeD20: d20Roll(10) } : {}),
            ...placement,
          },
        ),
    ],
  );

export const readyToAppear = (session = phantomBattle()) =>
  readyToComplete(session, 3, phantomSteedUnitId);

/** The battle after a whole casting, on the caster's turn. */
export const withPhantom = (
  session = phantomBattle(),
  placement: Placement = {},
) => settled(appeared(readyToAppear(session), placement));

/** The battle with this many more starts of a round before the spell runs out. */
export const withRoundsLeft = (play: BattlePlay, rounds: number): BattlePlay =>
  withCreature(play, phantomId, (steed) => ({
    ...steed,
    activeEffects: steed.activeEffects.map((effect) =>
      effect.kind === "spellBroughtCreature"
        ? {
            ...effect,
            expiresAt: {
              kind: "duration",
              durationTicks: elapsedTimeTicks(rounds),
            },
          }
        : effect,
    ),
  }));

/** The actor's Dispel Magic on the steed. */
export function dispelledSteed(play: BattlePlay): BattlePlay {
  const asked = begun(
    play,
    spellAct({ session: play.session, spellId: "dispel_magic" }),
  );
  const hole = askedHole(asked, "ongoingSpellTargetChoice");
  const target = { kind: "combatant", combatantId: phantomId } as const;
  return openedPlay(
    settledSession(
      answeredPlay(asked, {
        kind: hole.kind,
        holeId: hole.holeId,
        value: target,
        spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
      }),
    ),
  );
}

export const currentActorOf = ({ session }: BattlePlay): CombatantId =>
  currentActorId(session.state);

/** Creatures end their turns until it is this one's, at least once. */
export function untilTurnOf(play: BattlePlay, id: CombatantId): BattlePlay {
  let current = commanded(play, "endTurn");
  while (currentActorOf(current) !== id)
    current = commanded(current, "endTurn");
  return current;
}
