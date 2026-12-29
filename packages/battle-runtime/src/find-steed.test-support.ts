// Battles in which a caster summons the steed of Find Steed.
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  applyIsolatedHpDamageForTest,
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  transactionHoleForTest,
} from "./battle-runtime.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  discoverBattleActs,
  snapshotBattle,
  type AvailableBattleAct,
  type BattleFill,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import { optionalProperty } from "./optional-property.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

export const findSteedUnitId = "find_steed";
export const steedId = combatantId("unit-profile-find-steed-steed");
export const secondSteedId = combatantId(
  "unit-profile-find-steed-second-steed",
);
export const FORMS = { celestial: 1, fey: 2, fiend: 3 } as const;
/** The caster's spell attack modifier: 3 + 2. */
export const SPELL_ATTACK_BONUS = 5;
export const HIT = { total: 25, naturalD20: 15 } as const;

export type Placement = Parameters<typeof summonedCreaturePlacementFill>[1];

/** The caster takes the first turn, then the target. */
export function steedBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(findSteedUnitId)],
    spellSlots: [
      { spellLevel: 2, count: 2 },
      { spellLevel: 4, count: 1 },
    ],
    casterHp: 100,
    casterMaxHp: 100,
    targetHp: 100,
    targetMaxHp: 100,
    ...input,
  });
}

/** Answers one question at a time, the way a host does. */
export function answered(
  session: BattleRuntimeSession,
  { subject }: Pick<AvailableBattleAct, "subject">,
  answers: readonly ((result: BattleRuntimeTransactionResult) => BattleFill)[],
): BattleRuntimeTransactionResult {
  let result = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  for (const answer of answers) {
    if (result.tag !== "needsHoles")
      throw new Error(`Expected a question, got ${result.tag}.`);
    result = settleBattleRuntimeTransaction({
      session: result.resolution.session,
      transaction: result.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [answer(result)] },
    });
  }
  return result;
}

export function settled(
  result: BattleRuntimeTransactionResult,
): BattleRuntimeSession {
  if (result.tag !== "settled")
    throw new Error(
      `Expected a settled battle, got ${result.tag}${
        result.tag === "invalid" ? `: ${result.resolution.message}` : ""
      }.`,
    );
  return result.session;
}

export function castSteed(
  session: BattleRuntimeSession,
  placement: Placement = {},
  slotLevel = 2,
  spellId = findSteedUnitId,
): BattleRuntimeTransactionResult {
  return answered(session, spellAct({ session, spellId, slotLevel }), [
    (result) =>
      summonedCreaturePlacementFill(
        transactionHoleForTest(result, "summonedCreaturePlacement"),
        { combatantId: steedId, ...placement },
      ),
  ]);
}

/** The battle after a casting, on the caster's turn. */
export const withSteed = (
  session = steedBattle(),
  ...cast: [placement?: Placement, slotLevel?: number]
) => settled(castSteed(session, ...cast));

export function actOf(
  session: BattleRuntimeSession,
  is: (act: AvailableBattleAct) => boolean,
): AvailableBattleAct {
  const act = discoverBattleActs(session).find(is);
  if (act === undefined) throw new Error("Expected the act.");
  return act;
}

export const turnEnded = (session: BattleRuntimeSession) =>
  settled(
    answered(
      session,
      actOf(
        session,
        ({ subject }) =>
          subject.tag === "runtimeCommand" && subject.command === "endTurn",
      ),
      [],
    ),
  );

/** The caster's act on its own turn. */
export const concentrationEnded = (session: BattleRuntimeSession) =>
  settled(
    answered(
      session,
      actOf(
        session,
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "endConcentration",
      ),
      [],
    ),
  );

/** A hit of the acting creature's first attack, with `die` for each of its dice. */
export function attacked(
  session: BattleRuntimeSession,
  attackerId: CombatantId,
  targetId: CombatantId,
  die: number,
  disposition?: "ordinaryDamage" | "knockOut",
  laterAnswers: Parameters<typeof answered>[2] = [],
): BattleRuntimeSession {
  const act = actOf(
    session,
    ({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.actorId === attackerId,
  );
  return settled(
    answered(session, act, [
      (result) =>
        attackTargetFill(
          transactionHoleForTest(result, "targetChoice"),
          attackerId,
          targetId,
        ),
      (result) => {
        const roll = transactionHoleForTest(result, "attackRoll");
        return attackRollFill(roll, {
          ...HIT,
          ...optionalProperty("rollMode", roll.rollMode),
        });
      },
      (result) => {
        const roll = transactionHoleForTest(result, "rolledDice");
        if (!("damageDice" in roll))
          throw new Error("Expected an attack's damage dice.");
        return damageRollFillWithGroups(
          roll,
          roll.damageDice.groups.map(({ dice }) => Array(dice).fill(die)),
        );
      },
      ...(disposition === undefined
        ? []
        : [
            (result: BattleRuntimeTransactionResult) =>
              attackDamageDispositionFill(
                transactionHoleForTest(result, "attackDamageDisposition"),
                { kind: disposition },
              ),
          ]),
      ...laterAnswers,
    ]),
  );
}

export const order = ({ state }: BattleRuntimeSession) =>
  snapshotBattle(state).turnOrder;
export const snapshotOf = (
  { state }: BattleRuntimeSession,
  id: CombatantId,
) => {
  const creature = snapshotBattle(state).combatants.find(
    (candidate) => candidate.combatantId === id,
  );
  if (creature === undefined) throw new Error("Expected the creature.");
  return creature;
};
export const has = ({ state }: BattleRuntimeSession, id: CombatantId) =>
  state.combatants.has(id);

export const damaged = (
  session: BattleRuntimeSession,
  id: CombatantId,
  hp: number,
): BattleRuntimeSession => {
  const creature = requireCombatant(session.state, id);
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(
      id,
      applyIsolatedHpDamageForTest(creature, Number(creature.hp) - hp, {
        deathFailuresAtZeroHp: 1,
      }),
    ),
  });
};
