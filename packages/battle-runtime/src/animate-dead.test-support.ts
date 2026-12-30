// Battles in which a caster makes creatures with Animate Dead, whose casting
// takes ten turns.
import { statBlockId } from "@dnd/shared/game-facts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { transactionHoleForTest } from "./battle-runtime.test-support.ts";
import type { BattleRuntimeTransactionResult } from "./battle-runtime-transaction.ts";
import {
  actOf,
  answered,
  settled,
  turnEnded,
} from "./find-steed.test-support.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import {
  spellCasterId,
  statBlockCatalog,
} from "./unit-profile-admission-catalog.test-support.ts";
import { statBlockWithCreatureType } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  reanimatedCreaturesFill,
  spellAct,
  summonedCreatureOrdersFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

export const animateDeadUnitId = "animate_dead";
export const FORMS = { skeleton: 1, zombie: 2 } as const;
export const skeletonId = combatantId("reanimated-skeleton");
export const zombieId = combatantId("reanimated-zombie");
/** A Small Humanoid that can die in the battle. */
export const humanoidId = combatantId("reanimation-humanoid");
export const beastId = combatantId("reanimation-beast");

type BattleInput = Parameters<typeof spellBattle>[0];

export const catalogStatBlock = (id: string) =>
  assertStatBlockForTest(statBlockCatalog, statBlockId(id));

/** The caster acts on 20, the target on 10, the Humanoid on 4, the Beast on 3. */
export function reanimationBattle({
  preparedSpells = [],
  ...input
}: Partial<BattleInput> = {}): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(animateDeadUnitId), ...preparedSpells],
    spellSlots: [
      { spellLevel: 3, count: 3 },
      { spellLevel: 4, count: 1 },
      { spellLevel: 9, count: 1 },
    ],
    casterSummonableStatBlocks: [
      catalogStatBlock("stat_block_skeleton"),
      catalogStatBlock("stat_block_zombie"),
    ],
    casterHp: 100,
    casterMaxHp: 100,
    targetHp: 100,
    targetMaxHp: 100,
    statBlockTargets: [
      {
        combatantId: humanoidId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 4,
      },
      {
        combatantId: beastId,
        statBlock: statBlockWithCreatureType("beast"),
        initiative: 3,
      },
    ],
    ...input,
  });
}

export const actingIn = ({ state }: BattleRuntimeSession) =>
  snapshotBattle(state).currentActorId;

/** The battle at the next start of this creature's turn. */
export function atNextTurnOf(
  session: BattleRuntimeSession,
  creatureId: CombatantId,
): BattleRuntimeSession {
  const next = turnEnded(session);
  return actingIn(next) === creatureId ? next : atNextTurnOf(next, creatureId);
}

/** The act that begins or goes on with a casting of the spell at the level. */
export function longCastingAct(
  session: BattleRuntimeSession,
  command: "startSpellCasting" | "continueSpellCasting",
  slotLevel: number,
  spellId = animateDeadUnitId,
) {
  return discoverBattleActs(session).find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      act.subject.tag === "runtimeCommand" &&
      act.subject.command === command &&
      invocation?.spellId === spellId &&
      invocation.tag === "spellSlot" &&
      Number(invocation.slotLevel) === slotLevel
    );
  });
}

/** No creature that could answer the casting with a Reaction sees it. */
const nobodyReacts: BattleFill = {
  kind: "targetSpatialFacts",
  holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
  spatialFacts: [],
};

/** The caster's tenth turn of casting, with its Magic action taken. */
export function readyToComplete(
  session: BattleRuntimeSession,
  slotLevel = 3,
  spellId = animateDeadUnitId,
): BattleRuntimeSession {
  const casting = (
    current: BattleRuntimeSession,
    command: Parameters<typeof longCastingAct>[1],
  ) => {
    const act = longCastingAct(current, command, slotLevel, spellId);
    if (act === undefined) throw new Error(`Expected ${command}.`);
    const cast = answered(current, act, []);
    return settled(
      cast.tag === "needsHoles"
        ? answered(current, act, [() => nobodyReacts])
        : cast,
    );
  };
  return Array.from({ length: 9 }).reduce<BattleRuntimeSession>(
    (current) =>
      casting(atNextTurnOf(current, spellCasterId), "continueSpellCasting"),
    casting(session, "startSpellCasting"),
  );
}

export type Creatures = Parameters<typeof reanimatedCreaturesFill>[1];

export const oneSkeleton: Creatures = [
  { combatantId: skeletonId, formOrdinal: FORMS.skeleton },
];
export const oneZombie: Creatures = [
  { combatantId: zombieId, formOrdinal: FORMS.zombie },
];

/** The last act of a casting that is ready, with its answer. */
export function completed(
  session: BattleRuntimeSession,
  creatures: Creatures,
  value: Parameters<typeof reanimatedCreaturesFill>[2] = {},
  slotLevel = 3,
): BattleRuntimeTransactionResult {
  return answered(
    session,
    spellAct({ session, spellId: animateDeadUnitId, slotLevel }),
    [
      (result) =>
        reanimatedCreaturesFill(
          transactionHoleForTest(result, "reanimatedCreatures"),
          creatures,
          value,
        ),
    ],
  );
}

/** The battle after a whole casting, on the caster's turn. */
export const withReanimated = (
  creatures: Creatures,
  session = reanimationBattle(),
  slotLevel = 3,
) =>
  settled(
    completed(readyToComplete(session, slotLevel), creatures, {}, slotLevel),
  );

export const isOrdersAct = ({
  subject,
}: Pick<ReturnType<typeof discoverBattleActs>[number], "subject">): boolean =>
  subject.tag === "runtimeCommand" &&
  subject.command === "orderSummonedCreatures";

export function ordering(
  session: BattleRuntimeSession,
  creatureIds: ReadonlyNonEmptyArray<CombatantId>,
  orders: "nextTurn" | "untilComplete",
  distanceFeet = 5,
): BattleRuntimeTransactionResult {
  return answered(session, actOf(session, isOrdersAct), [
    (result) =>
      summonedCreatureOrdersFill(
        transactionHoleForTest(result, "summonedCreatureOrders"),
        creatureIds,
        orders,
        distanceFeet,
      ),
  ]);
}

/** The actions and commands the creature is offered on the turn it is taking. */
export const offered = (session: BattleRuntimeSession): readonly string[] => [
  ...new Set(
    discoverBattleActs(session).map(({ subject }) =>
      subject.tag === "action"
        ? subject.action
        : subject.tag === "runtimeCommand"
          ? subject.command
          : subject.tag,
    ),
  ),
];
