import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  discoverBattleActCandidates,
  discoverBattleActs,
  endTurn,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  singleTargetSavingThrowOutcomeFill,
  snapshotBattle,
  spellAct,
  spellCasterId,
  spellTargetId,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission.test-support.ts";

export const confusionUnitId = "confusion";

type SpellBattleInput = NonNullable<Parameters<typeof spellBattle>[0]>;
type Act = ReturnType<typeof discoverBattleActs>[number];

export const clubbedTarget: SpellBattleInput = {
  targetAttack: zeroAbilityWeaponAttack("weapon_club"),
};

export function confusionBattle(
  input: SpellBattleInput = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(confusionUnitId)],
    spellSlots: [{ spellLevel: 4, count: 1 }],
    ...input,
  });
}

export function withState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

export function confusionAct(
  session: BattleRuntimeSession,
): ReturnType<typeof spellAct> {
  return spellAct({ session, spellId: confusionUnitId, slotLevel: 4 });
}

type Outcomes = {
  readonly failed?: readonly CombatantId[];
  readonly succeeded?: readonly CombatantId[];
};

export function saveFill(
  act: Act,
  { failed = [], succeeded = [] }: Outcomes,
): BattleFill {
  return savingThrowOutcomeFill(
    requireHole(act.initialHoles, "savingThrowOutcome"),
    [
      ...failed.map((targetId) => ({ targetId, succeeded: false })),
      ...succeeded.map((targetId) => ({ targetId, succeeded: true })),
    ].map((outcome) => ({ ...outcome, withoutRoll: true as const })),
  );
}

export function castConfusion(
  session: BattleRuntimeSession,
  outcomes: Outcomes,
): BattleState {
  const act = confusionAct(session);
  return requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [saveFill(act, outcomes)],
    }),
  ).state;
}

/** Ends the current turn, rolling for the next creature's behavior. */
export function turnWithRolls(
  session: BattleRuntimeSession,
  faces: readonly number[],
): BattleRuntimeSession {
  const { state } = session;
  const actorId = snapshotBattle(state).currentActorId;
  const fills = faces.reduce<readonly BattleFill[]>(
    (filled, face) => [
      ...filled,
      damageRollFillWithGroups(
        requireResultHole(
          endTurn({ state, actorId, fills: filled }),
          "rolledDice",
        ),
        [[face]],
      ),
    ],
    [],
  );
  return withState(
    session,
    requireResolved(endTurn({ state, actorId, fills })).state,
  );
}

/** The target's turn after it failed the save and rolled these faces. */
export function confusedTargetTurn(
  input: SpellBattleInput,
  faces: readonly number[],
): BattleRuntimeSession {
  const session = confusionBattle(input);
  return turnWithRolls(
    withState(session, castConfusion(session, { failed: [spellTargetId] })),
    faces,
  );
}

export function endTurnWithSave(
  state: BattleState,
  actorId: CombatantId,
  succeeded: boolean,
): BattleResolutionResult {
  const save = requireResultHole(
    endTurn({ state, actorId }),
    "savingThrowOutcome",
  );
  return endTurn({
    state,
    actorId,
    fills: [singleTargetSavingThrowOutcomeFill(save, actorId, succeeded)],
  });
}

export function isConfused(state: BattleState, id: CombatantId): boolean {
  return requireCombatant(state, id).activeEffects.some(
    ({ kind }) => kind === "rolledTurnBehavior",
  );
}

export function canMove(state: BattleState, id: CombatantId): boolean {
  return discoverBattleActCandidates(state).some(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "move" &&
      subject.actorId === id,
  );
}

/** What the target can do on its turn, each kind of act once. */
export function targetActs(session: BattleRuntimeSession): readonly string[] {
  return [
    ...new Set(
      discoverBattleActs(session)
        .filter(({ subject }) => subject.actorId === spellTargetId)
        .map(({ subject }) =>
          subject.tag === "runtimeCommand"
            ? `command:${subject.command}`
            : subject.tag === "action"
              ? `action:${subject.action}`
              : subject.tag,
        ),
    ),
  ];
}

function attackActs(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject, presentation }) =>
    subject.tag === "action" &&
    subject.action === "attack" &&
    presentation.kind === "attack"
      ? [{ subject, name: presentation.name }]
      : [],
  );
}

export function attackNames(session: BattleRuntimeSession): readonly string[] {
  return [...new Set(attackActs(session).map(({ name }) => name))];
}

export function attackAct(session: BattleRuntimeSession, attackName: string) {
  const act = attackActs(session).find(({ name }) => name === attackName);
  if (act === undefined) throw new Error(`Expected a ${attackName} attack.`);
  return act;
}

/** The target's attack on the caster or another creature, up to its attack roll. */
export function targetedAttack(
  session: BattleRuntimeSession,
  attackName: string,
  defenderId: CombatantId = spellCasterId,
) {
  const { subject } = attackAct(session, attackName);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject, fills });
  const fills = [
    attackTargetFill(
      requireResultHole(resolve([]), "targetChoice"),
      spellTargetId,
      defenderId,
    ),
  ];
  return {
    subject,
    fills,
    roll: requireResultHole(resolve(fills), "attackRoll"),
  };
}

export function missWithAttack(
  session: BattleRuntimeSession,
  attackName: string,
): BattleResolutionResult {
  const { subject, fills, roll } = targetedAttack(session, attackName);
  return resolveBattleSubject({
    state: session.state,
    subject,
    fills: [...fills, attackRollFill(roll, { total: 1, naturalD20: 1 })],
  });
}
