// A Fighter hits a first creature with a Greataxe, then turns Cleave or Horde
// Breaker on others beside it, one host message at a time. Every creature can be
// under Resistance against Slashing, whose d4 its question asks for
// (spells.md:4632), and the Fighter under Ray of Enfeeblement, whose d8 comes
// before it (spells.md:4499).
import { classLevel, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  begun,
  openedPlay,
  submitToBattle,
  turnEnded,
} from "./battle-play.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleId,
  battleProcedureExecutionRefForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinId,
  greataxeWeaponMasterySelections,
  huntersPreyUnitRef,
  interruptDecisionFill,
  masteryCleaveUnitRefs,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionModifierUnitRef,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  skeletonId,
  startBattleSessionRight,
  targetFill,
  testGreataxeAttack,
  uncannyDodgeUnit,
  unitFeatureDecisionFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import {
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { secondTargetFact } from "./sanctuary-follow-up-attacks.test-support.ts";
import { reopenedCast } from "./spell-cast-reactions.test-support.ts";
import {
  spellTargetFill,
  withResistanceEffect,
  withSyntheticConcentration,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const FIRST = goblinId;
export const SECOND = skeletonId;
export const THIRD = wizardId;
export const HIT_POINTS = 30;
/** What the weapon's die, the Ray's d8 and each creature's d4 show. */
export const WEAPON_DIE = 8;
export const RAY_DIE = 3;
export const RESISTANCE_DIE = 2;
export const HIT = { total: 15, naturalD20: 10 } as const;
export const MISS = { total: 3, naturalD20: 2 } as const;

export type FollowUpUse = "Cleave" | "Horde Breaker";
type Rolled = typeof HIT | typeof MISS;

type FollowUpBattle = {
  readonly uses: readonly FollowUpUse[];
  readonly wards?: readonly CombatantId[];
  readonly ray?: true;
  readonly concentrating?: readonly CombatantId[];
  /** The creature that has this Reaction, on its own to be hit or hurt. */
  readonly reactor?: {
    readonly id: CombatantId;
    readonly reaction: "shield" | "hellish_rebuke" | "uncanny_dodge";
  };
  /** The third creature Readied a Fire Bolt at the Fighter, for a hit. */
  readonly readiedFireBolt?: true;
  readonly secondHitPoints?: number;
  /** A flat weapon's damage, like the Blowgun's, takes no damage roll. */
  readonly flatDamage?: number;
  /** The first creature has the turn, and its move provokes the Fighter. */
  readonly provokes?: true;
};

function greataxe(flatDamage: number | undefined) {
  const attack = testGreataxeAttack();
  return flatDamage === undefined
    ? attack
    : {
        ...attack,
        weapon: {
          ...attack.weapon,
          damage: {
            kind: "flat" as const,
            amount: flatDamage,
            damageType: attack.weapon.damage.damageType,
          },
        },
      };
}

const withReaction = (
  reaction: NonNullable<FollowUpBattle["reactor"]>["reaction"],
): Partial<Parameters<typeof characterSeed>[0]> =>
  reaction === "uncanny_dodge"
    ? {
        classLevels: [{ className: "rogue", level: 5 }],
        unitFeatures: [
          characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
            { className: "rogue", level: classLevel(5) },
          ]),
        ],
        characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
      }
    : {
        classLevels: [{ className: "wizard", level: 3 }],
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(reaction)],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      };

/** The third creature Readies Fire Bolt for a hit, and ends its turn. */
function fireBoltReadied(session: BattleRuntimeSession): BattleRuntimeSession {
  const ready = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "actionSpell" &&
      subject.mode.tag === "ready" &&
      subject.mode.trigger === "attackHit",
  );
  if (ready === undefined) throw new Error("Expected to Ready Fire Bolt.");
  return turnEnded(begun(openedPlay(session), ready)).session;
}

export function followUpBattle(input: FollowUpBattle): BattleRuntimeSession {
  const { uses, wards = [], reactor } = input;
  const beside = (id: CombatantId, initiative: number, hp = HIT_POINTS) =>
    characterSeed({
      combatantId: id,
      displayName: String(id),
      initiative,
      currentHp: hp,
      maxHp: HIT_POINTS,
      attack: null,
      ...(reactor?.id === id ? withReaction(reactor.reaction) : {}),
      ...(input.readiedFireBolt === true && id === THIRD
        ? {
            spellcasting: wizardSpellcasting({
              cantrips: [spellRecord("fire_bolt")],
              preparedSpells: [],
            }),
          }
        : {}),
    });
  const started = startBattleSessionRight({
    battleId: battleId("follow-up-attack-table"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [
          ...(uses.includes("Cleave") ? masteryCleaveUnitRefs() : []),
          ...(uses.includes("Horde Breaker")
            ? [huntersPreyUnitRef("hordeBreaker")]
            : []),
        ],
        ...(uses.includes("Cleave")
          ? { weaponMasteries: greataxeWeaponMasterySelections() }
          : {}),
        attack: greataxe(input.flatDamage),
        currentHp: HIT_POINTS,
        maxHp: HIT_POINTS,
      }),
      beside(FIRST, input.provokes === true ? 25 : 10),
      beside(SECOND, 9, input.secondHitPoints),
      beside(THIRD, input.readiedFireBolt === true ? 30 : 8),
    ],
  });
  const session =
    input.readiedFireBolt === true ? fireBoltReadied(started) : started;
  const warded = wards.reduce(
    (state, id) => withResistanceEffect(state, id, "slashing", false),
    session.state,
  );
  const concentrating = (input.concentrating ?? []).reduce(
    withSyntheticConcentration,
    warded,
  );
  return battleRuntimeSessionForTest({
    ...session,
    state:
      input.ray === true
        ? withRayOfEnfeeblementEffect(concentrating, fighterId, SECOND)
        : concentrating,
  });
}

/** The state with this creature under this caster's Ray of Enfeeblement. */
export const withRayOfEnfeeblementEffect = (
  state: BattleState,
  enfeebledId: CombatantId,
  casterId: CombatantId,
): BattleState =>
  battleStateWithAllocatedEffectForTest({
    state,
    ownerId: enfeebledId,
    effect: {
      kind: "sourceDamageRollPenalty",
      sourceProcedureRef: battleProcedureExecutionRefForTest("ray"),
      sourceCombatantId: casterId,
      amount: { dice: 1, dieSize: 8 },
      expiresAt: { kind: "concentration", combatantId: casterId },
    },
  });

type Script = {
  /** The attack rolls in order; all others hit. */
  readonly rolls?: readonly Rolled[];
  /** Whom Cleave and Horde Breaker turn to, in order. */
  readonly targets?: readonly CombatantId[];
  /** The uses that the Fighter declines. */
  readonly declines?: readonly FollowUpUse[];
  /** The order of the things that happen at the hit. */
  readonly order?: readonly string[];
};

const usePhrase = (use: FollowUpUse) => `Use ${use}`;

const questionName = (hole: BattleHole) => {
  if ("spellDamageReduction" in hole && hole.spellDamageReduction !== undefined)
    return `Resistance die of ${hole.spellDamageReduction.targetId}`;
  // The die's own hole names the damage roll that it lowers.
  return "sourceDamageRollPenalty" in hole &&
    hole.sourceDamageRollPenalty !== undefined
    ? `Ray die of ${rayDieHit(hole.sourceDamageRollPenalty.damageRollHoleId)}`
    : hole.label;
};
const rayDieHit = (damageRollHoleId: string) =>
  damageRollHoleId.includes("cleave")
    ? "Cleave"
    : damageRollHoleId.includes("horde-breaker")
      ? "Horde Breaker"
      : "the first attack";

/** The faces that this question's dice show: a Reaction's spell rolls ones. */
function facesOf(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
): readonly number[] {
  if ("spellDamageReduction" in hole) return [RESISTANCE_DIE];
  if ("sourceDamageRollPenalty" in hole) return [RAY_DIE];
  const spellDice = /^Spell damage \((\d+)d/.exec(hole.label)?.[1];
  return spellDice === undefined
    ? [WEAPON_DIE]
    : Array.from({ length: Number(spellDice) }, () => 1);
}

/** The table's true answers, each made for the question that asks it. */
function answersOf(session: BattleRuntimeSession, script: Script) {
  const selection = attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(session.state, "Greataxe"),
  );
  const rolls = [...(script.rolls ?? [])];
  const targets = [...(script.targets ?? [SECOND, THIRD])];
  const nearSources = (
    hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
    targetId: CombatantId,
  ) =>
    hole.damageTakenReactionRequests === undefined
      ? []
      : damageSourceFactsAsAsked(hole, {
          nearSourceId: fighterId,
          reactorIds: [FIRST, SECOND, THIRD],
          reactorSeesSource: true,
        }).filter(({ reactorId }) => reactorId === targetId);
  return (question: BattleHole): BattleFill =>
    Match.value(question).pipe(
      Match.discriminators("kind")({
        targetChoice: (hole): BattleFill => {
          if (hole.attack === undefined)
            return spellTargetFill(hole, "fire_bolt", THIRD, fighterId);
          const request = hole.targetSpatialFactRequest;
          if (request === undefined)
            return attackTargetFill(
              hole,
              fighterId,
              FIRST,
              selection,
              nearSources(hole, FIRST),
            );
          const targetId = targets.shift();
          if (targetId === undefined) throw new Error("No target is left.");
          return targetFill(hole, targetId, [
            attackTargetSpatialFact(fighterId, targetId, selection),
            secondTargetFact(request, targetId),
            ...nearSources(hole, targetId),
          ]);
        },
        attackRoll: (hole): BattleFill =>
          attackRollFill(hole, rolls.shift() ?? HIT),
        rolledDice: (hole): BattleFill =>
          damageRollFillWithGroups(hole, [facesOf(hole)]),
        savingThrowOutcome: (hole): BattleFill =>
          savingThrowOutcomeFill(hole, [
            { targetId: fighterId, succeeded: false, withoutRoll: true },
          ]),
        unitFeatureDecision: (hole): BattleFill =>
          unitFeatureDecisionFill(
            hole,
            script.declines?.map(usePhrase).includes(hole.label) === true
              ? "decline"
              : "use",
          ),
        simultaneousEffectOrder: (hole): BattleFill =>
          simultaneousEffectOrderFill(hole, script.order),
        concentrationSavingThrow: (hole): BattleFill =>
          concentrationSavingThrowFill(hole, true),
        movement: (hole): BattleFill =>
          movementFill(hole, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: fighterId,
                distanceFeet: movementFeet(5),
                ...selection,
              },
            ],
          }),
      }),
      Match.orElse(({ kind, label }) => {
        throw new Error(`Unexpected question ${kind} ${label}.`);
      }),
    );
}

/** What a message to the battle came to. */
type Sent =
  | { readonly tag: "taken" }
  | { readonly tag: "settled" }
  | { readonly tag: "refused"; readonly message: string };

/** The host's side of one act of the Fighter, or of the move that provokes it. */
export function followUpTable(
  initial: BattleRuntimeSession,
  script: Script & {
    /** Saves the battle and opens it again after each message. */
    readonly reopens?: boolean;
    readonly subject?: BattleSubject;
  } = {},
) {
  type Transaction = Parameters<typeof submitToBattle>[1];
  type Operation = Parameters<typeof submitToBattle>[2];
  type Result = ReturnType<typeof submitToBattle>;
  type Frontier = Extract<
    Result,
    { readonly tag: "needsHoles" }
  >["resolution"]["envelope"]["frontier"];
  let session = initial;
  let transaction: Transaction = null;
  let frontier: Frontier | null = null;
  let subject =
    script.subject ?? fighterAttackSubject(initial.state, "Greataxe");
  const answerTo = answersOf(initial, script);
  const submit = (operation: Operation): Sent => {
    const result = submitToBattle(session, transaction, operation);
    if (result.tag === "invalid")
      return { tag: "refused", message: result.resolution.message };
    if (result.tag === "defect") throw new Error("Expected no defect.");
    if (result.tag === "settled") {
      ({ session } = result);
      transaction = null;
      frontier = null;
      return { tag: "settled" };
    }
    ({ frontier } = result.resolution.envelope);
    const pending = {
      session: result.resolution.session,
      transaction: result.transaction,
    };
    ({ session, transaction } =
      script.reopens === true ? reopenedCast(pending) : pending);
    if (frontier.kind === "holes") subject = frontier.replaySubject;
    return { tag: "taken" };
  };
  const send = (...fills: readonly BattleFill[]): Sent =>
    submit({ kind: "ordinarySubject", subject, fills });
  const question = (): BattleHole => {
    if (frontier?.kind !== "holes")
      throw new Error(`Expected a question, got ${frontier?.kind}.`);
    return frontier.holes[0];
  };
  const decide = (
    choose: (
      choices: Extract<
        Frontier,
        { readonly kind: "interruptDecision" }
      >["choices"],
      responderId: CombatantId,
    ) => BattleInterruptDecision,
  ): Sent => {
    if (frontier?.kind !== "interruptDecision")
      throw new Error(`Expected a Reaction window, got ${frontier?.kind}.`);
    const { choices, decisionHole } = frontier;
    const [responderId] = decisionHole.eligibleResponders;
    if (responderId === undefined) throw new Error("Expected a responder.");
    return submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(decisionHole, choose(choices, responderId)),
    });
  };
  send();
  return {
    send,
    /** The question that is open, by its name. */
    asks: () => questionName(question()),
    isAtWindow: () => frontier?.kind === "interruptDecision",
    /** The right answer to the open question, which is not sent yet. */
    answer: () => answerTo(question()),
    /** Answers up to this question, or to a Reaction window or the end. */
    playTo: (name?: string) => {
      const asked: string[] = [];
      const answers: BattleFill[] = [];
      while (
        frontier?.kind === "holes" &&
        (name === undefined || questionName(question()) !== name)
      ) {
        const answer = answerTo(question());
        asked.push(questionName(question()));
        answers.push(answer);
        const sent = send(answer);
        if (sent.tag === "refused") throw new Error(sent.message);
        if (asked.length > 24) throw new Error(`Asked again: ${asked.at(-1)}.`);
      }
      return { asked, answers };
    },
    /** Nobody takes the Reaction. */
    declines: () =>
      decide((_, responderId) => ({ kind: "decline", responderId })),
    /** The one creature that can react does, whatever its Reaction is. */
    takes: () =>
      decide(([choice], responderId) => {
        if (choice?.kind === "reactionModifier") {
          const { procedureRef, kind: modifierKind } = choice.modifier;
          return {
            kind: "resolve",
            responderId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef,
              modifierKind,
              fills: [],
            },
          };
        }
        if (choice?.kind !== "nestedProcedure")
          throw new Error("Expected a Reaction.");
        const { subject: taken } = choice;
        if (
          taken.command !== "castTriggeredReactionSpell" &&
          taken.command !== "releaseReadiedSpell"
        )
          throw new Error(`Unexpected Reaction ${taken.command}.`);
        return {
          kind: "resolve",
          responderId,
          choice: {
            kind: taken.command,
            procedureRef: taken.procedureRef,
            fills: [],
          },
        };
      }),
    /** The Fighter takes the Opportunity Attack. */
    takesOpportunityAttack: () =>
      decide((choices, responderId) => {
        const [choice] = choices;
        if (
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "opportunityAttack"
        )
          throw new Error("Expected an Opportunity Attack.");
        return {
          kind: "resolve",
          responderId,
          choice: opportunityAttackProcedureSelectionForTest(choice, []),
        };
      }),
    lost: (id: CombatantId) =>
      Number(initial.state.combatants.get(id)?.hp) -
      Number(session.state.combatants.get(id)?.hp),
    wardIsUsed: (id: CombatantId) =>
      session.state.combatants
        .get(id)
        ?.activeEffects.some(
          (effect) =>
            effect.kind === "spellDamageReduction" && effect.usedThisTurn,
        ),
  };
}
