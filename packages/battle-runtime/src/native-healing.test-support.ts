/**
 * Plays healing, dying, turn-boundary and movement scenes through the ordinary
 * session transactions, Reaction windows included. A scene names each question
 * it expects, in order. The driver refuses an answer that the battle didn't ask
 * for and a scene that leaves a question open, and `asked` keeps the order.
 */
import { abilityModifier as battleAbilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet, type Condition } from "@dnd/shared/types";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterAttackSubjectForTest,
  characterSeed,
  chosenTargetFactsForTest,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  difficultyClass,
  findAct,
  interruptDecisionFill,
  readyDeclarationFillForTest,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  supportedBattleUnitRef,
  targetFill,
  testCharacterD20Statistics,
  testLibraryWeaponAttack,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
  snapshotBattle,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import type { BattleCreatureState } from "./battle-state-execution.ts";
import {
  knownWillingSpellTargetFill,
  linkedDefenseResistanceDamageShareSpellTargetFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Settlement = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Result = ReturnType<typeof submitToBattle>;
type Frontier = Extract<
  Result,
  { readonly tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
type Reaction = Extract<Frontier, { kind: "interruptDecision" }>;
type HoleOf<Kind extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;

/** One expected question with its answer. */
export type Answer =
  | {
      readonly kind: BattleHole["kind"];
      readonly fill: (hole: BattleHole, state: BattleState) => BattleFill;
      /** Passed over when the battle doesn't ask for it next. */
      readonly optional?: true;
    }
  | {
      readonly kind: "reaction";
      readonly responderId: CombatantId;
      readonly takes: boolean;
      /** Which offered Reaction, when a creature has several. */
      readonly command?: string;
    };

export function answer<const Kind extends BattleHole["kind"]>(
  kind: Kind,
  fill: (hole: HoleOf<Kind>, state: BattleState) => BattleFill,
): Answer {
  return {
    kind,
    fill: (hole, state) => {
      if (!isKind(hole, kind)) throw new Error(`Expected ${kind}.`);
      return fill(hole, state);
    },
  };
}

/** An answer to a question that the battle may or may not ask. */
export const ifAsked = (given: Answer): Answer =>
  given.kind === "reaction" ? given : { ...given, optional: true };

const passedOver = (given: Answer | undefined, frontier: Frontier): boolean =>
  given !== undefined &&
  given.kind !== "reaction" &&
  given.optional === true &&
  !(
    frontier.kind === "holes" &&
    frontier.holes.some(({ kind }) => kind === given.kind)
  );

const isKind = <Kind extends BattleHole["kind"]>(
  hole: BattleHole,
  kind: Kind,
): hole is HoleOf<Kind> => hole.kind === kind;

/** An attack's or a hostile spell's target. */
export const aim = (targetId: CombatantId, distanceFeet = 5): Answer =>
  answer("targetChoice", (hole) => {
    // Every creature that could answer the damage is near and sees its source.
    const seen = (hole.damageTakenReactionRequests ?? []).map(
      ({ requiresVisibleSource: _asked, ...request }) => ({
        ...request,
        reactorCanSeeSource: true,
      }),
    );
    if (hole.attack !== undefined)
      return attackTargetFill(
        hole,
        hole.attack.actorId,
        targetId,
        hole.attack.selection,
        [...chosenTargetFactsForTest(hole, targetId), ...seen],
        movementFeet(distanceFeet),
      );
    if (hole.spellTargetSpatialFactRequest === undefined)
      return targetFill(hole, targetId);
    const fill = spellTargetFill(hole, "", spellCaster(hole), targetId);
    return { ...fill, spatialFacts: [...(fill.spatialFacts ?? []), ...seen] };
  });

/** A friend's own target, willing where the spell asks. */
export const aimWilling = (targetId: CombatantId): Answer =>
  answer("targetChoice", (hole) => {
    const fill =
      hole.spellTargetSpatialFactRequest?.requiresKnownWillingTarget === true
        ? knownWillingSpellTargetFill
        : spellTargetFill;
    return fill(hole, "", spellCaster(hole), targetId);
  });

/** The creatures a spell names. */
export const aimAt = (...targetIds: readonly CombatantId[]): Answer =>
  answer("spellTargetList", (hole, state) =>
    spellTargetListFill(
      hole,
      snapshotBattle(state).currentActorId,
      "native-scene",
      targetIds,
    ),
  );

/** Warding Bond's touch: willing, both wearing the rings. */
export const bonds = (targetId: CombatantId): Answer =>
  answer("targetChoice", (hole) =>
    linkedDefenseResistanceDamageShareSpellTargetFill(
      hole,
      "",
      spellCaster(hole),
      targetId,
    ),
  );

function spellCaster(hole: HoleOf<"targetChoice">): CombatantId {
  const casterId = hole.spellTargetSpatialFactRequest?.casterId;
  if (casterId === undefined)
    throw new Error(`Expected a spell's target: ${JSON.stringify(hole)}`);
  return casterId;
}

/** An attack roll in the roll mode that the question gives. */
export const roll = (natural: number, total = natural + 5): Answer =>
  answer("attackRoll", (hole) =>
    attackRollFill(hole, {
      total,
      naturalD20: natural,
      rollMode: hole.rollMode ?? "normal",
    }),
  );

export const dice = (...groups: readonly (readonly number[])[]): Answer =>
  answer("rolledDice", (hole) => damageRollFillWithGroups(hole, groups));

export const save = (targetId: CombatantId, succeeded: boolean): Answer =>
  answer("savingThrowOutcome", (hole, state) => ({
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      ...("outcomeTargeting" in hole && hole.outcomeTargeting === "area"
        ? {
            area: {
              originAnchorId: snapshotBattle(state).currentActorId,
              affectedTargetIds: [targetId],
            },
          }
        : {}),
      outcomes: [{ targetId, succeeded, withoutRoll: true }],
    },
  }));

export const concentrates = (succeeded: boolean): Answer =>
  answer("concentrationSavingThrow", (hole) =>
    concentrationSavingThrowFill(hole, succeeded),
  );

export const deathSave = (natural: number): Answer =>
  answer("deathSavingThrow", (hole) => deathSavingThrowFill(hole, natural));

/** What a drop to 0 Hit Points does. */
export const drop = (
  kind: "ordinaryDamage" | "knockOut" | "zeroHitPointReplacement",
): Answer =>
  answer("attackDamageDisposition", (hole) => {
    const choice = hole.choices.find((candidate) => candidate.kind === kind);
    if (choice === undefined)
      throw new Error(`No ${kind} in ${JSON.stringify(hole.choices)}`);
    return attackDamageDispositionFill(hole, choice);
  });

export const temporaryHitPoints = (
  value: "keepExisting" | "replaceWithGranted",
): Answer =>
  answer("temporaryHitPointChoice", ({ holeId }) => ({
    kind: "temporaryHitPointChoice",
    holeId,
    value,
  }));

/** The order at a turn's start, by the kinds of what is due. */
export const startOrder = (...kinds: readonly string[]): Answer =>
  answer("startTurnOccurrenceOrder", (hole) => {
    const [first, second, ...rest] = kinds.map((kind) => {
      const due = hole.occurrences.find((option) => option.kind === kind);
      if (due === undefined)
        throw new Error(`No ${kind} in ${JSON.stringify(hole.occurrences)}`);
      return due.occurrenceId;
    });
    if (first === undefined || second === undefined)
      throw new Error("Expected two occurrences.");
    return {
      kind: "startTurnOccurrenceOrder",
      holeId: hole.holeId,
      value: { occurrenceIds: [first, second, ...rest] },
    };
  });

export const reacts = (responderId: CombatantId, command?: string): Answer => ({
  kind: "reaction",
  responderId,
  takes: true,
  ...(command === undefined ? {} : { command }),
});

export const declines = (responderId: CombatantId): Answer => ({
  kind: "reaction",
  responderId,
  takes: false,
});

/** One battle at the table. Each act settles before the next begins. */
export function table(opening: BattleRuntimeSession) {
  let session = opening;
  const asked: string[] = [];

  function play(subject: BattleSubject, answers: readonly Answer[]) {
    let transaction: Settlement["transaction"] = null;
    let result = submitToBattle(session, null, {
      kind: "ordinarySubject",
      subject,
      fills: [],
    });
    const left = [...answers];
    while (result.tag === "needsHoles") {
      session = result.resolution.session;
      transaction = result.transaction;
      const { frontier } = result.resolution.envelope;
      while (passedOver(left[0], frontier)) left.shift();
      const next = left.shift();
      asked.push(question(frontier));
      if (next === undefined) throw new Error(`Unanswered: ${open(frontier)}`);
      result = submitToBattle(
        session,
        transaction,
        operation(frontier, next, session.state),
      );
    }
    if (result.tag === "invalid")
      throw new Error(
        `Refused after ${asked.join(" | ")}: ${result.resolution.message}`,
      );
    if (result.tag === "defect")
      throw new Error(`Defect: ${JSON.stringify(result.issue)}`);
    const unasked = left.filter(
      (given) => given.kind === "reaction" || given.optional !== true,
    );
    if (unasked.length > 0)
      throw new Error(
        `Never asked: ${unasked.map(({ kind }) => kind).join(", ")} after ${asked.join(" | ")}`,
      );
    session = result.session;
  }

  const actorId = () => snapshotBattle(session.state).currentActorId;
  const creature = (id: CombatantId) => {
    const found = session.state.combatants.get(id);
    if (found === undefined) throw new Error(`No creature ${id}.`);
    return found;
  };
  const played = {
    session: () => session,
    state: () => session.state,
    /** The questions so far, in the order the battle asked them. */
    asked: () => asked.splice(0),
    actorId,
    creature,
    play,
    acts: () => discoverBattleActs(session),
    command: (command: string, ...answers: readonly Answer[]) => {
      play(commandAct(session, command).subject, answers);
    },
    cast: (spellId: string, ...answers: readonly Answer[]) => {
      play(castAct(session, spellId).subject, answers);
    },
    readies: (spellId: string, trigger = "afterDamage") => {
      play(castAct(session, spellId, trigger).subject, []);
    },
    attack: (weapon: string, ...answers: readonly Answer[]) => {
      play(attackOf(session.state, actorId(), weapon), answers);
    },
    readiesAttack: (on: string) => {
      const ready = findAct(session, {
        tag: "action",
        action: "ready",
        actorId: actorId(),
      });
      play(ready.subject, [
        answer("readyDeclaration", (hole) => {
          const response = hole.responseChoices.find(
            (choice) => choice.kind === "attack",
          );
          if (response === undefined) throw new Error("No attack to ready.");
          return readyDeclarationFillForTest(hole, on, response);
        }),
      ]);
      asked.splice(0);
    },
    endTurn: (...answers: readonly Answer[]) => {
      play(
        { tag: "runtimeCommand", command: "endTurn", actorId: actorId() },
        answers,
      );
    },
    /** Ends turns that ask nothing until it is `id`'s turn. */
    until: (id: CombatantId) => {
      do played.endTurn();
      while (actorId() !== id);
    },
    hp: (id: CombatantId) => Number(creature(id).hp),
    /** "alive", "dead" or the failed Death Saving Throws at 0 Hit Points. */
    life: (id: CombatantId) => lifeOf(creature(id)),
    temporary: (id: CombatantId) => Number(creature(id).tempHp),
    conditions: (id: CombatantId) => conditionsOf(session.state, id),
    armorClass: (id: CombatantId) =>
      snapshotBattle(session.state).combatants.find(
        (candidate) => candidate.combatantId === id,
      )?.armorClass,
  };
  return played;
}

export type Table = ReturnType<typeof table>;

export function conditionsOf(
  state: BattleState,
  id: CombatantId,
): readonly Condition[] {
  const creature = state.combatants.get(id);
  if (creature === undefined) throw new Error(`No creature ${id}.`);
  const conditions = combatantConditions(
    { ...BATTLE_WITHOUT_AURAS, grapples: state.grapples },
    creature,
  );
  return [
    ...(state.grapples.some(({ targetId }) => targetId === id)
      ? (["grappled"] as const)
      : []),
    ...(isIncapacitated(conditions) ? (["incapacitated"] as const) : []),
    ...(["paralyzed", "prone", "restrained", "unconscious"] as const).filter(
      (name) => conditions[name],
    ),
  ];
}

function attackOf(state: BattleState, id: CombatantId, name: string) {
  return state.combatants.get(id)?.origin.kind === "character"
    ? characterAttackSubjectForTest(state, id, name)
    : statBlockAttackSubjectForTest(state, id, name, "actions");
}

function commandAct(
  session: BattleRuntimeSession,
  command: string,
): AvailableBattleAct {
  const found = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
  if (found === undefined)
    throw new Error(`${command} isn't offered: ${offered(session)}`);
  return found;
}

function castAct(
  session: BattleRuntimeSession,
  spellId: string,
  trigger?: string,
): AvailableBattleAct {
  const found = discoverBattleActs(session).find((act) => {
    const { subject } = act;
    const mode = "mode" in subject ? subject.mode : undefined;
    const readied =
      typeof mode === "object" && mode.tag === "ready"
        ? mode.trigger
        : undefined;
    return (
      "procedureRef" in subject &&
      battleActSpellPresentation(act)?.invocation.spellId === spellId &&
      readied === trigger
    );
  });
  if (found === undefined)
    throw new Error(`${spellId} isn't offered: ${offered(session)}`);
  return found;
}

const offered = (session: BattleRuntimeSession) =>
  JSON.stringify(
    discoverBattleActs(session).map((act) => [
      act.subject.tag,
      "command" in act.subject ? act.subject.command : undefined,
      "action" in act.subject ? act.subject.action : undefined,
      "mode" in act.subject ? act.subject.mode : undefined,
      battleActSpellPresentation(act)?.invocation.spellId,
    ]),
  );

const open = (frontier: Frontier) => JSON.stringify(frontier).slice(0, 2500);

/** A question in a few words: what is asked, of whom, and the roll mode. */
function question(frontier: Frontier): string {
  if (frontier.kind === "interruptDecision")
    return `${frontier.trigger}: ${frontier.decisionHole.eligibleResponders.join(", ")}?`;
  return frontier.holes.map(holeInWords).join(" + ");
}

function holeInWords(hole: BattleHole): string {
  if (hole.kind === "attackRoll")
    return hole.rollMode === undefined || hole.rollMode === "normal"
      ? "attack roll"
      : `attack roll with ${hole.rollMode}`;
  if (hole.kind === "concentrationSavingThrow")
    return `concentration ${hole.combatantId} DC ${hole.dc}`;
  if (hole.kind === "attackDamageDisposition") return `drop ${hole.targetId}`;
  return hole.kind;
}

function operation(
  frontier: Frontier,
  given: Answer,
  state: BattleState,
): Settlement["operation"] {
  if (given.kind === "reaction") {
    if (frontier.kind !== "interruptDecision")
      throw new Error(
        `Expected a Reaction of ${given.responderId}: ${open(frontier)}`,
      );
    return {
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        frontier.decisionHole,
        given.takes
          ? {
              kind: "resolve",
              responderId: given.responderId,
              choice: reactionSelection(frontier, given),
            }
          : { kind: "decline", responderId: given.responderId },
      ),
    };
  }
  if (frontier.kind !== "holes")
    throw new Error(`Expected ${given.kind}: ${open(frontier)}`);
  const hole = frontier.holes.find(({ kind }) => kind === given.kind);
  if (hole === undefined)
    throw new Error(`Expected ${given.kind}: ${open(frontier)}`);
  return {
    kind: "ordinarySubject",
    subject: frontier.replaySubject,
    fills: [given.fill(hole, state)],
  };
}

type Selection = Extract<
  Parameters<typeof interruptDecisionFill>[1],
  { readonly kind: "resolve" }
>["choice"];

function reactionSelection(
  frontier: Reaction,
  given: Extract<Answer, { readonly kind: "reaction" }>,
): Selection {
  const choice = frontier.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      responders(candidate.subject).includes(given.responderId) &&
      (given.command === undefined ||
        candidate.subject.command === given.command),
  );
  if (choice?.kind !== "nestedProcedure")
    throw new Error(`${given.responderId} isn't offered: ${open(frontier)}`);
  const { subject, initialHoles } = choice;
  const fills = initialHoles.flatMap((hole) =>
    hole.kind === "targetSpatialFacts" ? [targetFacts(hole)] : [],
  );
  if (subject.command === "releaseReadiedSpell")
    return {
      kind: "releaseReadiedSpell",
      procedureRef: subject.procedureRef,
      fills: [],
    };
  if (subject.command === "castTriggeredReactionSpell")
    return {
      kind: "castTriggeredReactionSpell",
      procedureRef: subject.procedureRef,
      fills,
    };
  if (subject.command === "releaseReadiedAttack") {
    return {
      kind: "releaseReadiedAttack",
      procedureRef: subject.procedureRef,
      targetId: subject.targetId,
      fills: [],
    };
  }
  if (subject.command === "opportunityAttack")
    return {
      kind: "opportunityAttack",
      selection:
        subject.attackAbility === undefined
          ? {
              procedureRef: subject.procedureRef,
              statBlockDamageSelection: subject.statBlockDamageSelection,
              ...(subject.statBlockAttackType === undefined
                ? {}
                : { statBlockAttackType: subject.statBlockAttackType }),
              ...(subject.attackDamageType === undefined
                ? {}
                : { attackDamageType: subject.attackDamageType }),
            }
          : {
              procedureRef: subject.procedureRef,
              attackAbility: subject.attackAbility,
              attackDamageType: subject.attackDamageType,
            },
      fills: [],
    };
  throw new Error(`No selection for ${JSON.stringify(subject)}`);
}

/** Every creature id that an offered Reaction names as its own. */
const responders = (
  subject: Extract<
    Reaction["choices"][number],
    { readonly kind: "nestedProcedure" }
  >["subject"],
): readonly unknown[] => [
  "readiedSpellCasterId" in subject ? subject.readiedSpellCasterId : undefined,
  "reactorId" in subject ? subject.reactorId : undefined,
  "actorId" in subject ? subject.actorId : undefined,
];

function targetFacts(hole: BattleHole): BattleFill {
  throw new Error(`Needs a table fact: ${JSON.stringify(hole)}`);
}

function lifeOf(creature: BattleCreatureState): string {
  const { hp, zeroHpLifecycle } = creature;
  if (zeroHpLifecycleIsTerminal(creature)) return "dead";
  if (Number(hp) > 0) return "alive";
  return zeroHpLifecycle.policy === "usesDeathSavingThrows"
    ? `dying ${JSON.stringify(zeroHpLifecycle.deathSaves)}`
    : "dead";
}

type Seed = Parameters<typeof characterSeed>[0];
type ClassName = NonNullable<Seed["classLevels"]>[number]["className"];

/** A character by what the scene needs of it. */
export function hero(input: {
  readonly id: CombatantId;
  readonly initiative: number;
  readonly className?: ClassName;
  readonly level?: number;
  readonly hp?: number;
  readonly maxHp?: number;
  readonly weapon?: string;
  readonly cantrips?: readonly string[];
  readonly spells?: readonly string[];
  readonly slots?: readonly (readonly [level: number, count: number])[];
  readonly relentless?: true;
  /** The Strength modifier of its weapon attack. */
  readonly strength?: number;
  readonly seed?: Partial<Seed>;
}) {
  const { className = "fighter", level = 1, maxHp = 20 } = input;
  const casts = input.cantrips !== undefined || input.spells !== undefined;
  const endurance = unitLibrary.requireUnit("orc_relentless_endurance");
  return characterSeed({
    combatantId: input.id,
    displayName: String(input.id),
    initiative: input.initiative,
    classLevels: [{ className, level }],
    d20Statistics: testCharacterD20Statistics({ str: 16, dex: 14 }),
    attack:
      input.weapon === undefined
        ? null
        : testLibraryWeaponAttack(
            input.weapon,
            battleAbilityModifier(input.strength ?? 3),
          ),
    currentHp: input.hp ?? maxHp,
    maxHp,
    ...(casts
      ? {
          spellcasting: wizardSpellcasting({
            className,
            cantrips: (input.cantrips ?? []).map(spellRecord),
            preparedSpells: (input.spells ?? []).map(spellRecord),
            spellSlots: (input.slots ?? [[1, 2]]).map(
              ([spellLevel, count]) => ({
                spellLevel,
                count,
              }),
            ),
          }),
        }
      : {}),
    ...(input.relentless === true
      ? {
          resources: [{ unit: endurance }],
          characterUnitRefs: [supportedBattleUnitRef(endurance)],
        }
      : {}),
    ...input.seed,
  });
}

export const wizard = combatantId("wizard");
export const cleric = combatantId("cleric");
export const orc = combatantId("orc");
export const foe = combatantId("foe");
export const second = combatantId("second");

type Combatant = Parameters<
  typeof startBattleSessionRight
>[0]["combatants"][number];

/** The table of a battle, with a grapple that already holds if one is given. */
export const battle = (
  combatants: readonly Combatant[],
  grapple?: { readonly by: CombatantId; readonly of: CombatantId },
): Table =>
  table(
    startBattleSessionRight({
      battleId: battleId("native-scene"),
      combatants: [...combatants],
      ...(grapple === undefined
        ? {}
        : {
            initialHandGrapples: [
              {
                grapplerId: grapple.by,
                targetId: grapple.of,
                escapeDc: difficultyClass(13),
              },
            ],
          }),
    }),
  );

/** A level 3 caster with 30 Hit Points and slots of levels 1 and 2. */
export const caster = (
  id: CombatantId,
  initiative: number,
  className: ClassName,
  spells: readonly string[],
  cantrips: readonly string[] = [],
  seed: Partial<Seed> = {},
) =>
  hero({
    id,
    initiative,
    className,
    level: 3,
    maxHp: 30,
    spells,
    cantrips,
    slots: [
      [1, 4],
      [2, 2],
    ],
    seed,
  });
