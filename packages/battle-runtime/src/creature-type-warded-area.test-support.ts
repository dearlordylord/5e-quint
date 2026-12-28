import type { CreatureType } from "@dnd/shared/game-facts";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { movementFeet, spellSlotLevel } from "@dnd/shared/types";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
} from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { creatureTypeWardedAreas } from "./battle-reducer/creature-type-warded-area.ts";
import type { BattleCreatureTypeWardedAreaChoice } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import type { BattleFill, BattleRuntimeSession, BattleState } from "./index.ts";
import {
  requireHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  conditionApplicationPreventedByCreatureTypeProtection,
  requireCombatant,
  resolveBattlePossessionAttempt,
  spellAct,
  spellCasterId,
  spellRecord,
} from "./unit-profile-admission.test-support.ts";

export const wardSpellId = "magic_circle";
export const wardAreaId = battleAreaId("warded-area");
export const fiendId = combatantId("warded-area-fiend");
export const beastId = combatantId("warded-area-beast");

/** A point as far away as the spell reaches. */
export const WARD_POINT = {
  ...POINT_IN_PLAIN_VIEW,
  distanceFeet: movementFeet(10),
};

export type WardChoice = Partial<BattleCreatureTypeWardedAreaChoice>;

/** A caster of the ward and a target, with a Fiend and a Beast after them. */
export function wardBattle(
  {
    fiend = statBlockWithCreatureType("fiend"),
    ...input
  }: Omit<Parameters<typeof spellBattle>[0], "statBlockTargets"> & {
    readonly fiend?: StatBlockRecord;
  } = {},
  otherSpellIds: readonly string[] = [],
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [wardSpellId, ...otherSpellIds].map((id) =>
      spellRecord(id),
    ),
    spellSlots: [
      { spellLevel: 3, count: 3 },
      { spellLevel: 5, count: 1 },
      { spellLevel: 8, count: 1 },
    ],
    statBlockTargets: [
      {
        combatantId: fiendId,
        statBlock: fiend,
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

export function withState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

/** What the battle says to the act and its answers, given the way a host does. */
function played(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  fills: readonly BattleFill[] = [],
) {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills },
  }).resolution;
}

/** The battle after an act that has to settle. */
export function settled(
  result: ReturnType<typeof played>,
): BattleRuntimeSession {
  if (result.tag === "resolved") return result.session;
  throw new Error(`Expected a settled act, got ${JSON.stringify(result)}.`);
}

/** What the source can't do to the target, each asked where the rule applies. */
export function hindered(
  { state }: BattleRuntimeSession,
  sourceId: CombatantId,
  targetId: CombatantId,
) {
  const target = requireCombatant(state, targetId);
  const prevented = (condition: "charmed" | "frightened" | "prone") =>
    conditionApplicationPreventedByCreatureTypeProtection(
      state,
      sourceId,
      target,
      condition,
    );
  return {
    charmed: prevented("charmed"),
    frightened: prevented("frightened"),
    prone: prevented("prone"),
    possession: resolveBattlePossessionAttempt({
      state,
      sourceCombatantId: sourceId,
      targetId,
    }).tag,
  };
}

/** The battle at the next start of this creature's turn. */
export function atNextTurnOf(
  session: BattleRuntimeSession,
  creatureId: CombatantId,
): BattleRuntimeSession {
  const next = settled(
    played(session, {
      tag: "runtimeCommand",
      actorId: currentActorId(session.state),
      command: "endTurn",
    }),
  );
  return currentActorId(next.state) === creatureId
    ? next
    : atNextTurnOf(next, creatureId);
}

function wardProcedureRef(session: BattleRuntimeSession, slotLevel: 3 | 5) {
  return requireCharacterSpellProcedureRefForTest(
    session,
    spellCasterId,
    spellSlotInvocationRef(
      wardSpellId,
      spellSlotLevel(slotLevel),
      "creatureTypeWardedArea",
    ),
  );
}

export function castingAction(
  session: BattleRuntimeSession,
  command: "startSpellCasting" | "continueSpellCasting",
  slotLevel: 3 | 5 = 3,
  fills: readonly BattleFill[] = [],
) {
  return played(
    session,
    {
      tag: "runtimeCommand",
      actorId: spellCasterId,
      command,
      procedureRef: wardProcedureRef(session, slotLevel),
    },
    fills,
  );
}

/** The caster's tenth turn of casting, with its Magic action taken. */
export function readyToComplete(
  session: BattleRuntimeSession,
  slotLevel: 3 | 5 = 3,
): BattleRuntimeSession {
  const started = settled(
    castingAction(session, "startSpellCasting", slotLevel),
  );
  return Array.from({ length: 9 }).reduce<BattleRuntimeSession>(
    (casting) =>
      settled(
        castingAction(
          atNextTurnOf(casting, spellCasterId),
          "continueSpellCasting",
          slotLevel,
        ),
      ),
    started,
  );
}

export function wardFill(
  session: BattleRuntimeSession,
  choice: WardChoice = {},
  slotLevel: 3 | 5 = 3,
): { readonly subject: BattleSubject; readonly fill: BattleFill } {
  const act = spellAct({ session, spellId: wardSpellId, slotLevel });
  return {
    subject: act.subject,
    fill: {
      kind: "spellAreaChoice",
      holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
      value: {
        kind: "creatureTypeWardedArea",
        areaId: wardAreaId,
        casterSightFacts: WARD_POINT,
        creatureTypes: ["fiend"],
        direction: "keepsOut",
        insideIds: [],
        ...choice,
      },
    },
  };
}

export function completeWard(
  session: BattleRuntimeSession,
  choice: WardChoice = {},
  slotLevel: 3 | 5 = 3,
) {
  const { subject, fill } = wardFill(session, choice, slotLevel);
  return played(session, subject, [fill]);
}

/** The battle once the caster has cast the ward, still on its turn. */
export function withWard(
  session: BattleRuntimeSession,
  choice: WardChoice = {},
  slotLevel: 3 | 5 = 3,
): BattleRuntimeSession {
  return settled(
    completeWard(readyToComplete(session, slotLevel), choice, slotLevel),
  );
}

export function onlyWard(state: BattleState) {
  const [ward, ...others] = creatureTypeWardedAreas(state);
  if (ward === undefined || others.length > 0) {
    throw new Error("Expected one warded area.");
  }
  return ward;
}

export function reportInside(
  session: BattleRuntimeSession,
  insideIds: readonly CombatantId[],
) {
  const { effectRef, sourceCombatantId } = onlyWard(session.state);
  return played(session, {
    tag: "runtimeCommand",
    actorId: currentActorId(session.state),
    command: "reportCreatureTypeWardedAreaOccupants",
    effectOwnerId: sourceCombatantId,
    effectRef,
    insideIds,
  });
}

export const AFFECTED_TYPES = [
  "celestial",
  "elemental",
  "fey",
  "fiend",
  "undead",
] as const satisfies readonly CreatureType[];
