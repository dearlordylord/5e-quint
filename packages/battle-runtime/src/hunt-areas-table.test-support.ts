/**
 * A table for hunting counterexamples among several targets of one effect: it
 * plays one act through the host transaction, records every question in order,
 * and can save and restore the battle at each pause.
 */
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  battleId,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  interruptDecisionFill,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  supportedBattleUnitRef,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleSpellAreaChoice,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { spawnedCompanionCurrentHitPoints } from "./companion-lifecycle-execution.ts";
import {
  admitCompanionToBattleRuntime,
  initiativeScore,
  snapshotBattle,
} from "./index.ts";
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { spawnedCompanionFormEligibilityForSpell } from "@dnd/surface/surface/find-familiar-forms";
import { statBlockCatalog } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  linkedDefenseResistanceDamageShareSpellTargetFill,
  selfOriginCubePushArea,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { Result } from "effect";

export type Ask<Kind extends BattleHole["kind"] = BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;

/** What the players say to each kind of question. `nth` counts from 0. */
export type Answers = {
  readonly [Kind in BattleHole["kind"]]?: (
    hole: Ask<Kind>,
    nth: number,
    state: BattleState,
  ) => BattleFill;
};

type Frontier = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
type Window = Extract<Frontier, { readonly kind: "interruptDecision" }>;

export type Played = {
  readonly session: BattleRuntimeSession;
  readonly asked: readonly BattleHole[];
  /** The kinds of the questions, with a Reaction window as `window:trigger`. */
  readonly log: readonly string[];
};

export const roll = (natural: number, bonus = 5) => ({
  total: natural + bonus,
  naturalD20: natural,
});

/** An attack roll in the mode that the question names, on two equal dice. */
export const attack = (hole: BattleHole, natural: number, bonus = 5) =>
  attackRollFill(hole, {
    ...roll(natural, bonus),
    ...(hole.kind !== "attackRoll" || hole.rollMode === undefined
      ? {}
      : { rollMode: hole.rollMode }),
  });

export const dice = (hole: BattleHole, ...groups: readonly number[][]) => {
  if (hole.kind !== "rolledDice") throw new Error("Expected damage dice.");
  return damageRollFillWithGroups(hole, groups);
};

export const keeps = (hole: BattleHole) =>
  concentrationSavingThrowFill(hole, true);
export const loses = (hole: BattleHole) =>
  concentrationSavingThrowFill(hole, false);
export const deathSave = deathSavingThrowFill;
export const saves = savingThrowOutcomeFill;

const restored = (
  session: BattleRuntimeSession,
  transaction: Parameters<typeof retainBattleRuntimeContinuation>[1],
) =>
  Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        ),
      ),
    ),
  );

/** Plays `subject` until it settles. `restore` saves and restores each pause. */
export function play(
  initial: BattleRuntimeSession,
  subject: BattleSubject,
  answers: Answers,
  options: {
    readonly restore?: boolean;
    readonly onWindow?: (
      window: Window,
      state: BattleState,
    ) => Parameters<typeof interruptDecisionFill>[1] | undefined;
  } = {},
): Played {
  const asked: BattleHole[] = [];
  const log: string[] = [];
  const counts = new Map<string, number>();
  let session = initial;
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  let operation: BattleRuntimeTransactionOperation = {
    kind: "ordinarySubject",
    subject,
    fills: [],
  };
  for (let step = 0; step < 80; step += 1) {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag === "settled")
      return { session: result.session, asked, log };
    if (result.tag !== "needsHoles")
      throw new Error(
        `${result.tag} after ${log.join(" > ")}: ${JSON.stringify(
          result.tag === "invalid"
            ? [result.resolution.reason, result.resolution.message]
            : result,
        ).slice(0, 1500)}\nanswer: ${JSON.stringify(operation).slice(0, 1500)}`,
      );
    session = result.resolution.session;
    transaction = result.transaction;
    if (options.restore === true)
      ({ session, transaction } = restored(session, transaction));
    const { frontier } = result.resolution.envelope;
    if (frontier.kind === "interruptDecision") {
      log.push(`window:${frontier.trigger}`);
      const decision = options.onWindow?.(frontier, session.state) ?? {
        kind: "decline" as const,
        responderId: frontier.decisionHole.eligibleResponders[0]!,
      };
      operation = {
        kind: "interruptDecision",
        fill: interruptDecisionFill(frontier.decisionHole, decision),
      };
      continue;
    }
    if (frontier.kind !== "holes")
      throw new Error(`Unexpected frontier ${JSON.stringify(frontier)}`);
    const hole = frontier.holes[0];
    const nth = counts.get(hole.kind) ?? 0;
    counts.set(hole.kind, nth + 1);
    asked.push(hole);
    log.push(hole.kind);
    const answer = answers[hole.kind] as
      | ((hole: BattleHole, nth: number, state: BattleState) => BattleFill)
      | undefined;
    if (answer === undefined)
      throw new Error(
        `No answer after ${log.join(" > ")}: ${JSON.stringify(hole).slice(0, 2500)}`,
      );
    operation = {
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills: [answer(hole, nth, session.state)],
    };
  }
  throw new Error(`The questions don't end: ${log.join(" > ")}`);
}

export function endTurnSubject(session: BattleRuntimeSession): BattleSubject {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected End Turn to be offered.");
  return act.subject;
}

export const endTurn = (
  session: BattleRuntimeSession,
  answers: Answers = {},
  options?: Parameters<typeof play>[3],
) => play(session, endTurnSubject(session), answers, options);

export const askedOf = <Kind extends BattleHole["kind"]>(
  { asked }: Played,
  kind: Kind,
) => asked.filter((hole): hole is Ask<Kind> => hole.kind === kind);

export const hp = (session: BattleRuntimeSession, id: CombatantId) =>
  Number(requireCombatant(session.state, id).hp);
export const tempHp = (session: BattleRuntimeSession, id: CombatantId) =>
  Number(requireCombatant(session.state, id).tempHp);
export const concentrates = (session: BattleRuntimeSession, id: CombatantId) =>
  requireCombatant(session.state, id).concentration !== null;
export const effectKinds = (session: BattleRuntimeSession, id: CombatantId) =>
  requireCombatant(session.state, id).activeEffects.map(({ kind }) => kind);

/** What the question asks the table about Reactions to the damage. */
const reactionFacts = (hole: Ask<"savingThrowOutcome">) =>
  "damageTakenReactionRequests" in hole &&
  hole.damageTakenReactionRequests !== undefined
    ? {
        spatialFacts: hole.damageTakenReactionRequests.map(
          ({ requiresVisibleSource: _asked, ...request }) => ({
            ...request,
            reactorCanSeeSource: true,
          }),
        ),
      }
    : {};

/** One creature's save, with the Reactions it lets others take. */
export const failsAlone =
  (targetId: CombatantId) =>
  (hole: Ask<"savingThrowOutcome">): BattleFill => ({
    ...saves(hole, [{ targetId, succeeded: false, withoutRoll: true }]),
    ...reactionFacts(hole),
  });

/** An area's save: each creature in the table's order, and if it succeeds. */
export const inArea =
  (
    originId: CombatantId,
    ...caught: readonly (readonly [CombatantId, "fails" | "succeeds"])[]
  ) =>
  (hole: Ask<"savingThrowOutcome">): BattleFill => {
    const affectedTargetIds = caught.map(([targetId]) => targetId);
    const outcomes = caught.map(([targetId, result]) => ({
      targetId,
      succeeded: result === "succeeds",
      withoutRoll: true as const,
    }));
    const area = areaFacts(hole, originId, affectedTargetIds, outcomes);
    return {
      kind: hole.kind,
      holeId: hole.holeId,
      ...reactionFacts(hole),
      value: { area, outcomes },
    };
  };

function areaFacts(
  hole: Ask<"savingThrowOutcome">,
  originId: CombatantId,
  affectedTargetIds: readonly CombatantId[],
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
  }[],
): BattleSpellAreaChoice {
  const kind =
    "areaInput" in hole && hole.areaInput !== undefined
      ? hole.areaInput.kind
      : undefined;
  const originAnchor = {
    kind: "combatant" as const,
    combatantId: originId,
  };
  if (kind === "pointOriginSphereSaveDamageArea")
    return { kind, originAnchor, affectedTargetIds, objectIgnitionFacts: [] };
  if (kind === "saveGatedAreaControlArea")
    return {
      kind,
      originAnchorId: originId,
      affectedTargetIds,
      cubeSideFeet: 30,
      affectedCreatureWitnesses: affectedTargetIds.map((targetId) => ({
        targetId,
        inCube: true,
        canSeePattern: true,
      })),
    };
  if (kind === "selfOriginCubePushArea")
    return {
      ...selfOriginCubePushArea(
        affectedTargetIds,
        outcomes.flatMap(({ targetId, succeeded }) =>
          succeeded ? [] : [targetId],
        ),
      ),
      originAnchorId: originId,
      unsecuredObjectPushes: [],
    };
  return { originAnchorId: originId, affectedTargetIds };
}

export const allFail = (
  originId: CombatantId,
  ...ids: readonly CombatantId[]
) => inArea(originId, ...ids.map((id) => [id, "fails"] as const));

/** Whoever's turn it is names these in the order that the damage takes them. */
export const inOrder =
  (...[first, second, ...rest]: readonly CombatantId[]) =>
  (hole: Ask<"simultaneousDamageOrder">): BattleFill => {
    if (first === undefined || second === undefined)
      throw new Error("Expected at least two creatures to order.");
    return {
      kind: hole.kind,
      holeId: hole.holeId,
      value: { damagedIds: [first, second, ...rest] },
    };
  };

/** W casts the area; A and B stand in it; the others as the scene says. */
export const W = combatantId("wizard");
export const A = combatantId("a");
export const B = combatantId("b");
export const C = combatantId("c");

export type Seed = Parameters<typeof characterSeed>[0];
type ClassName = NonNullable<Seed["classLevels"]>[number]["className"];

/** A level 5 character with 40 Hit Points and these spells. */
export const who = (
  id: CombatantId,
  initiative: number,
  className: ClassName,
  spells: readonly string[] = [],
  rest: Partial<Seed> = {},
  cantrips: readonly string[] = [],
) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: null,
    currentHp: 40,
    maxHp: 40,
    classLevels: [{ className, level: 5 }],
    spellcasting: wizardSpellcasting({
      className,
      cantrips: cantrips.map(spellRecord),
      preparedSpells: spells.map(spellRecord),
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 3 },
        { spellLevel: 3, count: 2 },
      ],
    }),
    ...rest,
  });

export const rebuker = (
  id: CombatantId,
  initiative: number,
  rest: Partial<Seed> = {},
) => who(id, initiative, "warlock", ["hellish_rebuke"], rest);

/** The Orc's Relentless Endurance, not used yet. */
export const relentless = (): Partial<Seed> => {
  const unit = unitLibrary.requireUnit("orc_relentless_endurance");
  return {
    resources: [{ unit }],
    characterUnitRefs: [supportedBattleUnitRef(unit)],
  };
};

export const started = (...combatants: ReturnType<typeof who>[]) =>
  startBattleSessionRight({ battleId: battleId("hunt"), combatants });

/** The act that casts the spell from its lowest slot, or readies it. */
export const cast = (
  session: BattleRuntimeSession,
  spellId: string,
  mode: "cast" | "attackHit" | "afterDamage" = "cast",
) => {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    const { subject } = candidate;
    return (
      (invocation?.tag === "spellSlot" || invocation?.tag === "cantrip") &&
      invocation.spellId === spellId &&
      (subject.tag === "actionSpell" || subject.tag === "bonusActionSpell") &&
      (mode === "cast"
        ? subject.mode.tag === "cast"
        : subject.mode.tag === "ready" && subject.mode.trigger === mode)
    );
  });
  if (act === undefined) throw new Error(`Expected ${spellId}: ${mode}.`);
  return act.subject;
};

export const actorOf = (session: BattleRuntimeSession) =>
  snapshotBattle(session.state).currentActorId;

/** The creature's next turn, everybody passing in between. */
export const nextTurnOf = (
  session: BattleRuntimeSession,
  id: CombatantId,
  answers: Answers = {},
) => {
  let next = endTurn(session, answers).session;
  while (actorOf(next) !== id) next = endTurn(next, answers).session;
  return next;
};

/** After `from` wards `to` with Warding Bond and ends its turn. */
export const bonded = (
  session: BattleRuntimeSession,
  from: CombatantId,
  to: CombatantId,
) =>
  endTurn(
    play(session, cast(session, "warding_bond"), {
      targetChoice: (hole) =>
        linkedDefenseResistanceDamageShareSpellTargetFill(
          hole,
          "warding_bond",
          from,
          to,
        ),
    }).session,
  ).session;

/** The first creature asked endures, and a later one falls. */
export const firstEndures = (
  hole: Ask<"attackDamageDisposition">,
  nth: number,
): BattleFill => {
  const wanted = nth === 0 ? "zeroHitPointReplacement" : "ordinaryDamage";
  const choice = hole.choices.find(({ kind }) => kind === wanted);
  if (choice === undefined) throw new Error(`Expected ${wanted}.`);
  return attackDamageDispositionFill(hole, choice);
};

type OnWindow = NonNullable<
  NonNullable<Parameters<typeof play>[3]>["onWindow"]
>;

/** These creatures cast their Reaction spell when asked. The others pass. */
export const reacting =
  (...ids: readonly CombatantId[]): OnWindow =>
  ({ choices, decisionHole }) => {
    const responderId = decisionHole.eligibleResponders.find((id) =>
      ids.includes(id),
    );
    for (const choice of choices)
      if (
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "castTriggeredReactionSpell" &&
        choice.subject.reactorId === responderId
      )
        return {
          kind: "resolve",
          responderId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [],
          },
        };
    return undefined;
  };

/** The creature releases its readied spell when asked; then `others` react. */
export const releasing =
  (releaserId: CombatantId, ...others: readonly CombatantId[]): OnWindow =>
  (window, state) => {
    for (const choice of window.choices)
      if (
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedSpell"
      )
        return {
          kind: "resolve",
          responderId: releaserId,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: choice.subject.procedureRef,
            readiedSpellCasterId: releaserId,
            fills: [],
          },
        };
    return reacting(...others)(window, state);
  };

/** What became of a creature that may be dying. */
export const lifeOf = (session: BattleRuntimeSession, id: CombatantId) => {
  const { hp: left, zeroHpLifecycle } = requireCombatant(session.state, id);
  if (left > 0) return Number(left);
  if (zeroHpLifecycle.policy !== "usesDeathSavingThrows") return "destroyed";
  const { deathSaves } = zeroHpLifecycle;
  return deathSaves.tag === "dying"
    ? `dying, ${deathSaves.deathSaves.failures} failed`
    : deathSaves.tag;
};

export const slotsSpent = (session: BattleRuntimeSession, id: CombatantId) => {
  const { origin } = requireCombatant(session.state, id);
  return origin.kind === "character"
    ? (origin.spellcasting?.spellSlots ?? []).reduce(
        (sum, { expended }) => sum + Number(expended),
        0,
      )
    : 0;
};

export const conditionsOf = (session: BattleRuntimeSession, id: CombatantId) =>
  snapshotBattle(session.state).combatants.find(
    (creature) => creature.combatantId === id,
  )?.conditions ?? [];

const FAMILIAR_FORMS = spawnedCompanionFormEligibilityForSpell(
  spellRecord("find_familiar"),
);

/** The owner's familiar, a Cat with 1 Hit Point, that acts at `initiative`. */
export const withCat = (
  session: BattleRuntimeSession,
  ownerId: CombatantId,
  catId: CombatantId,
  initiative = 1,
): BattleRuntimeSession => {
  const currentHp = spawnedCompanionCurrentHitPoints(Hp(1));
  const [creatureType] = FAMILIAR_FORMS?.creatureTypeOverrideChoices ?? [];
  if (
    FAMILIAR_FORMS === null ||
    creatureType === undefined ||
    typeof currentHp === "string"
  )
    throw new Error("Expected Find Familiar's forms.");
  return Result.getOrThrow(
    admitCompanionToBattleRuntime({
      session,
      ownerId,
      companionId: catId,
      identity: {
        tag: "retainedBetweenBattles",
        durableCompanionId: `durable:${catId}`,
      },
      protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
      catalog: statBlockCatalog,
      formEligibility: {
        formAccess: "spawnedCompanion",
        eligibility: FAMILIAR_FORMS,
      },
      manifestation: {
        tag: "embodiedOutsideBattle",
        storedForm: {
          formAccess: "spawnedCompanion",
          formSelection: { tag: "normalNamedForm", formId: "cat" },
          resolvedStatBlockId: statBlockId("stat_block_cat"),
        },
        creatureTypeOverride: creatureType.creatureType,
        hitPoints: { currentHp, tempHp: Hp(0) },
        ammunitionStocks: [],
        initiative: initiativeScore(initiative),
        placement: { kind: "unoccupiedSpaceWithinSpellRange" },
      },
    }),
  );
};
