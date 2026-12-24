// A battle where two casters each have Conjure Woodland Beings, Spirit
// Guardians, Insect Plague, Black Tentacles, Wall of Fire and Wind Wall
// prepared, for the same-spell overlap tests: the first caster acts first, the
// target second and the second caster third, so the second caster's castings
// are always the more recent.
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import conjureWoodlandBeingsInput from "../../surface/content/conjure_woodland_beings.json";
import spiritGuardiansInput from "../../surface/content/spirit_guardians.json";
import insectPlagueInput from "../../surface/content/insect_plague.json";
import blackTentaclesInput from "../../surface/content/black_tentacles.json";
import wallOfFireInput from "../../surface/content/wall_of_fire.json";
import windWallInput from "../../surface/content/wind_wall.json";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type {
  BattleActiveEffect,
  BattleResolutionResult,
  BattleSpellAreaIdentityChoice,
  BattleState,
} from "./battle-state-execution.ts";
import type { SameSpellAreaMembership } from "./battle-subjects.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battleAreaId,
  type BattleAreaId,
  combatantId,
  type CombatantId,
} from "./identity.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  insectPlagueAreaFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

export const TARGET_HP = 100;
export const secondCasterId = combatantId("same-spell-overlap-second-caster");
export { spellCasterId as firstCasterId, spellTargetId as saverId };

export type OverlapSpell =
  | "conjure_woodland_beings"
  | "spirit_guardians"
  | "insect_plague"
  | "black_tentacles"
  | "wall_of_fire"
  | "wind_wall";
export type OverlapSlotLevel = 4 | 5 | 6;
export type AreaEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "originAttached" | "stationary";
  }
>;

function spellRecord(input: unknown): SpellRecord {
  const unit = decodeUnitRecordSync(input);
  if (unit.kind !== "spell") throw new Error("Expected a spell record.");
  return unit;
}

const SPELLS = [
  spellRecord(conjureWoodlandBeingsInput),
  spellRecord(spiritGuardiansInput),
  spellRecord(insectPlagueInput),
  spellRecord(blackTentaclesInput),
  spellRecord(wallOfFireInput),
  spellRecord(windWallInput),
];
const SLOTS = [
  { spellLevel: 4, count: 2 },
  { spellLevel: 5, count: 1 },
  { spellLevel: 6, count: 1 },
] as const;

/** The two casters' battle, before anyone casts. */
type OverlapObservers = Pick<
  Parameters<typeof spellBattle>[0],
  "casterConditions" | "targetConditions" | "casterUnitRefs"
>;

export function overlapBattle(
  observers: OverlapObservers = {},
): BattleRuntimeSession {
  return spellBattle({
    ...observers,
    preparedSpells: SPELLS,
    spellSlots: SLOTS,
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    extraTargetIds: [secondCasterId],
    extraTargetSpellcasting: wizardSpellcasting({
      preparedSpells: SPELLS,
      spellSlots: SLOTS,
    }),
  });
}

/** The state once the current actor ends its turn. */
export function endedTurn(state: BattleState): BattleState {
  const result = endTurn({ state, actorId: currentActorId(state) });
  if (result.tag !== "resolved") throw new Error(result.tag);
  return result.state;
}

/** The state on this creature's next turn. */
export function turnOf(state: BattleState, actorId: CombatantId): BattleState {
  let next = endedTurn(state);
  while (currentActorId(next) !== actorId) next = endedTurn(next);
  return next;
}

function wallArea(areaId: BattleAreaId): BattleSpellAreaIdentityChoice {
  return {
    kind: "anchoredPointOriginWallArea",
    areaId,
    originAnchor: { kind: "tableSelectedPoint" },
  };
}

const AREA_VALUES: Record<
  Exclude<OverlapSpell, "insect_plague">,
  (areaId: BattleAreaId) => BattleSpellAreaIdentityChoice
> = {
  conjure_woodland_beings: (areaId) => ({ kind: "selfEmanationArea", areaId }),
  spirit_guardians: (areaId) => ({
    kind: "casterDesignatedSelfEmanationArea",
    areaId,
    unaffectedCreatureIds: [],
  }),
  black_tentacles: (areaId) => ({
    kind: "unanchoredPointOriginGroundSquareArea",
    areaId,
    casterSightFacts: POINT_IN_PLAIN_VIEW,
  }),
  wall_of_fire: wallArea,
  wind_wall: wallArea,
};

/** The current actor casts the spell at this level; nobody is designated. */
export function cast(input: {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly spell: OverlapSpell;
  readonly slotLevel: OverlapSlotLevel;
}): BattleState {
  const act = spellAct({
    session: battleRuntimeSessionForTest({
      ...input.session,
      state: input.state,
    }),
    spellId: input.spell,
    slotLevel: input.slotLevel,
  });
  const area = requireHole(act.initialHoles, "spellAreaChoice");
  const areaId = battleAreaId(
    `same-spell-overlap:${currentActorId(input.state)}:${input.spell}`,
  );
  const areaFill =
    input.spell === "insect_plague"
      ? insectPlagueAreaFill(area, areaId)
      : {
          kind: "spellAreaChoice" as const,
          holeId: area.holeId,
          value: AREA_VALUES[input.spell](areaId),
        };
  const first = resolveBattleSubject({
    state: input.state,
    subject: act.subject,
    fills: [areaFill],
  });
  const cast =
    input.spell === "spirit_guardians"
      ? resolveBattleSubject({
          state: input.state,
          subject: act.subject,
          fills: [
            areaFill,
            damageTypeChoiceFill(
              requireResultHole(first, "damageTypeChoice"),
              "radiant",
            ),
          ],
        })
      : first;
  if (cast.tag !== "resolved") {
    throw new Error(cast.tag === "invalid" ? cast.message : cast.tag);
  }
  return cast.state;
}

/** The caster's damage area: its Emanation, or its spell that stays put. */
export function areaOf(state: BattleState, casterId: CombatantId): AreaEffect {
  const effect = requireCombatant(state, casterId).activeEffects.find(
    (candidate): candidate is AreaEffect =>
      candidate.kind === "persistentAreaSaveDamage" &&
      (candidate.lifecycle === "originAttached" ||
        candidate.lifecycle === "stationary"),
  );
  if (effect === undefined) throw new Error(`Expected ${casterId}'s area.`);
  return effect;
}

/** Membership facts: whether each named caster's area holds the saver. */
export function membership(
  state: BattleState,
  holds: readonly (readonly [CombatantId, boolean])[],
): SameSpellAreaMembership {
  return holds.map(([casterId, holdsSaver]) => ({
    effectRef: areaOf(state, casterId).effectRef,
    holdsSaver,
  }));
}

/** By default the saver ends its turn in this area. */
export function saveSubject(
  state: BattleState,
  casterId: CombatantId,
  sameSpellAreaMembership?: SameSpellAreaMembership,
  trigger:
    | "turnEndInArea"
    | "firstEntryOnTurn"
    | "appearsInArea" = "turnEndInArea",
) {
  const effect = areaOf(state, casterId);
  return {
    tag: "runtimeCommand" as const,
    actorId: spellTargetId,
    command: "persistentAreaSaveDamageSave" as const,
    areaMembershipTrigger: {
      kind: trigger,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
    ...(sameSpellAreaMembership === undefined
      ? {}
      : { sameSpellAreaMembership }),
  };
}

function diceCount(label: string): number {
  const match = /\((\d+)d\d+\)/.exec(label);
  if (match?.[1] === undefined) throw new Error(`No dice in ${label}.`);
  return Number(match[1]);
}

/**
 * The save against the caster's area, failed, with every damage die rolling
 * 1; the first result that isn't a request for those holes.
 */
export function failedSave(
  state: BattleState,
  subject: ReturnType<typeof saveSubject>,
): BattleResolutionResult {
  const needsSave = resolveBattleSubject({ state, subject, fills: [] });
  if (needsSave.tag !== "needsHoles") return needsSave;
  const saveFill = singleTargetSavingThrowOutcomeFill(
    requireResultHole(needsSave, "savingThrowOutcome"),
    spellTargetId,
    false,
  );
  const needsDamage = resolveBattleSubject({
    state,
    subject,
    fills: [saveFill],
  });
  const damage = requireResultHole(needsDamage, "rolledDice");
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      saveFill,
      damageRollFillWithGroups(damage, [
        Array.from({ length: diceCount(damage.label) }, () => 1),
      ]),
    ],
  });
}

/** The state after a failed save that must resolve. */
export function afterFailedSave(
  state: BattleState,
  subject: ReturnType<typeof saveSubject>,
): BattleState {
  const result = failedSave(state, subject);
  if (result.tag !== "resolved") {
    throw new Error(result.tag === "invalid" ? result.message : result.tag);
  }
  return result.state;
}

/** The saver's Hit Points. */
export function saverHp(state: BattleState): number {
  return Number(requireCombatant(state, spellTargetId).hp);
}

export type Casting = readonly [OverlapSpell, OverlapSlotLevel];

// The first caster's casting on its turn, then the second caster's on its own
// turn, which is later; then the saver's next turn, which it ends in the areas.
export function castings(
  first: Casting,
  second?: Casting,
  observers: OverlapObservers = {},
) {
  const session = overlapBattle(observers);
  const [firstSpell, firstLevel] = first;
  const afterFirst = cast({
    session,
    state: session.state,
    spell: firstSpell,
    slotLevel: firstLevel,
  });
  const secondTurn = turnOf(afterFirst, secondCasterId);
  if (second === undefined) {
    return { session, state: turnOf(secondTurn, spellTargetId) };
  }
  const [secondSpell, secondLevel] = second;
  const afterSecond = cast({
    session,
    state: secondTurn,
    spell: secondSpell,
    slotLevel: secondLevel,
  });
  return { session, state: turnOf(afterSecond, spellTargetId) };
}
