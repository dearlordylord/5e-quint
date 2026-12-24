// A move played question by question through the host's transactions, the
// battle saved and loaded at each of them, with the Reactions it provokes.
import {
  classLevel,
  d20Roll,
  movementFeet,
} from "@dnd/shared/types";
import {
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  fighterId,
  findHole,
  goblinId,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  requireAttackDamageDice,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  supportedBattleUnitRef,
  testLongswordAttack,
  testMovementPath,
  triggeredUseDecisionFill,
  uncannyDodgeUnit,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  ATTACK_TARGET_HOLE_ID,
} from "./battle-reducer/battle-runtime-protocol.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  interruptChoiceResponderId,
} from "./battle-state-execution.ts";
import {
  endTurn,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  castThroughReactions,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  monster,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";
import {
  flyUnitId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  knownWillingSpellTargetFill,
  knownWillingSpellTargetListFill,
  spellAct,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";

export type Seed = Omit<Parameters<typeof characterSeed>[0], "initiative">;
type SessionSeed = Parameters<
  typeof startBattleSessionRight
>[0]["combatants"][number];
type MovementValue = Parameters<typeof movementFill>[1];
type WithoutThreats<Value> = Value extends unknown
  ? Omit<Value, "provokedOpportunityAttacks">
  : never;
type Movement = WithoutThreats<MovementValue>;

export const moverId = fighterId;
export const firstId = goblinId;
export const secondId = combatantId("second-enemy");
export const START_HP = 200;
/** Every damage die shows 3. */
export const DIE = 3;

export const caster = (
  spells: readonly string[],
  spellLevel: 1 | 2 | 3,
  count = 1,
): Seed => ({
  spellcasting: wizardSpellcasting({
    cantrips: [],
    preparedSpells: spells.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel, count }],
  }),
});

const units = (...ids: readonly string[]) =>
  ids.map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id)));

export const uncannyDodge: Seed = {
  unitFeatures: [
    characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
      { className: "rogue", level: classLevel(5) },
    ]),
  ],
  characterUnitRefs: units("rogue_uncanny_dodge"),
};
export const retaliation: Seed = {
  attack: testLongswordAttack(),
  unitFeatures: [
    characterBattleFeatureInitForTest(
      unitLibrary.requireUnit("barbarian_retaliation"),
      [{ className: "barbarian", level: classLevel(10) }],
    ),
  ],
  characterUnitRefs: units("barbarian_retaliation"),
};

export const mover = (seed: Seed = {}): SessionSeed =>
  characterSeed({
    currentHp: START_HP,
    maxHp: START_HP,
    ...seed,
    initiative: 10,
  });
export const enemy = (slug: string, id: CombatantId = firstId): SessionSeed =>
  monster(slug, id, 5);
const druid = characterSeed({
  combatantId: wizardId,
  displayName: "Druid",
  initiative: 20,
  attack: null,
  ...caster([spikeGrowthUnitId], 2),
});

export const battle = (...combatants: readonly SessionSeed[]): BattleRuntimeSession =>
  startBattleSessionRight({
    battleId: battleId("move-after-reaction"),
    combatants: [...combatants],
  });

const strikeOf = (
  state: BattleState,
  id: CombatantId,
  attackName: string,
): MovementValue["provokedOpportunityAttacks"][number] => ({
  reactorId: id,
  distanceFeet: movementFeet(5),
  ...attackExecutionSelectionForSubjectForTest(
    statBlockAttackSubjectForTest(state, id, attackName, "actions"),
  ),
});

export const HEROIC_INSPIRATION = HEROIC_INSPIRATION_REROLL_EFFECT_KIND;
export const single = (d20: number) =>
  ({ tag: "single", naturalD20: d20Roll(d20) }) as const;
export const inspired = (state: BattleState) => {
  const { origin } = creature(state, moverId);
  return origin.kind === "character" ? origin.heroicInspiration : undefined;
};

type Choices = {
  readonly session: BattleRuntimeSession;
  readonly movement?: Movement;
  readonly threats: readonly (readonly [CombatantId, string])[];
  /** Who declines what it is offered; the rest react. */
  readonly declines?: readonly CombatantId[];
  /** The total of every attack roll. */
  readonly total?: number;
  /** The mover's own attack roll, if not that. */
  readonly ownRoll?: (
    hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
  ) => BattleFill;
  /** The facts about its damage that the first attacker's hit comes with. */
  readonly facts?: readonly TargetFact[];
  readonly concentration?: (asked: number, hole: BattleHole) => BattleFill;
};

/** Plays a declared move to its end, saved and loaded at every question. */
export const walked = ({
  session,
  movement = { distanceFeet: 30 },
  threats,
  declines = [],
  total = 30,
  ownRoll,
  facts = [],
  concentration = (_asked, hole) => concentrationSavingThrowFill(hole, true),
}: Choices) => {
  const asked: string[] = [];
  let concentrationSaves = 0;
  const answer = (hole: BattleHole): BattleFill => {
    asked.push(
      hole.kind === "attackRoll" && hole.rollMode !== undefined
        ? `${hole.kind} (${hole.rollMode})`
        : hole.kind,
    );
    switch (hole.kind) {
      case "movement":
        return movementFill(hole, {
          ...movement,
          provokedOpportunityAttacks: threats.map(([id, attack]) =>
            strikeOf(session.state, id, attack),
          ),
        });
      case "attackRoll":
        if (ownRoll !== undefined && hole.label.includes("longsword"))
          return ownRoll(hole);
        return attackRollFill(hole, {
          total,
          naturalD20: 9,
          ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
        });
      case "concentrationSavingThrow":
        concentrationSaves += 1;
        return concentration(concentrationSaves, hole);
      case "attackDamageDisposition":
        return attackDamageDispositionFill(hole, { kind: "ordinaryDamage" });
      case "simultaneousEffectOrder":
        return simultaneousEffectOrderFill(hole);
      case "triggeredUseDecision":
        return triggeredUseDecisionFill(hole, "use");
      case "savingThrowOutcome":
        return savingThrowOutcomeFill(hole, [
          { targetId: firstId, succeeded: false, withoutRoll: true },
        ]);
      case "rolledDice":
        return damageRollFillWithGroups(
          hole,
          "damageDice" in hole
            ? requireAttackDamageDice(hole).map(({ dice }) =>
                Array.from({ length: Number(dice) }, () => DIE),
              )
            : [[DIE, DIE]],
        );
      default:
        throw new Error(`Unexpected question ${hole.kind} ${hole.label}.`);
    }
  };
  const { outcome, windows, state } = castThroughReactions({
    session,
    subject: { tag: "runtimeCommand", actorId: moverId, command: "move" },
    answer,
    decide: (responderId, pending) =>
      declines.includes(responderId)
        ? { kind: "decline", responderId }
        : reactionOf(
            responderId,
            pending,
            responderId === firstId ? facts : [],
          ),
    reopen: reopenedCast,
  });
  if (outcome !== "settled") throw new Error(`The move is ${outcome}.`);
  return { state, asked, offered: windows };
};

const reactionOf = (
  responderId: CombatantId,
  state: BattleState,
  facts: readonly TargetFact[],
): BattleInterruptDecision => {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (offered) => interruptChoiceResponderId(offered) === responderId,
  );
  if (choice === undefined) throw new Error("Expected a Reaction.");
  if (choice.kind === "reactionModifier")
    return {
      kind: "resolve",
      responderId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: choice.modifier.kind,
        fills: [],
      },
    };
  const { subject } = choice;
  if (subject.command === "opportunityAttack") {
    const plain = opportunityAttackProcedureSelectionForTest(choice);
    return {
      kind: "resolve",
      responderId,
      choice:
        facts.length === 0
          ? plain
          : {
              ...plain,
              fills: [
                {
                  kind: "targetSpatialFacts",
                  holeId: ATTACK_TARGET_HOLE_ID,
                  spatialFacts: [
                    attackTargetDistanceSpatialFact(
                      responderId,
                      moverId,
                      plain.selection,
                      movementFeet(5),
                    ),
                    ...facts,
                  ],
                },
              ],
            },
    };
  }
  if (subject.command === "castTriggeredReactionSpell")
    return {
      kind: "resolve",
      responderId,
      choice: {
        kind: "castTriggeredReactionSpell",
        procedureRef: subject.procedureRef,
        fills: [],
      },
    };
  if (subject.command !== "retaliationAttack")
    throw new Error(`Unexpected Reaction ${subject.command}.`);
  const selection = attackExecutionSelectionForSubjectForTest(
    characterAttackSubjectForTest(state, moverId, "Longsword"),
  );
  return {
    kind: "resolve",
    responderId,
    choice: {
      kind: "retaliationAttack",
      selection,
      fills: [
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_TARGET_HOLE_ID,
          spatialFacts: [
            attackTargetDistanceSpatialFact(
              moverId,
              subject.targetId,
              selection,
              movementFeet(5),
            ),
          ],
        },
      ],
    },
  };
};

export const creature = (state: BattleState, id: CombatantId) => {
  const found = state.combatants.get(id);
  if (found === undefined) throw new Error(`Expected ${id}.`);
  return found;
};
export const lost = (before: BattleState, after: BattleState, id = moverId) =>
  Number(creature(before, id).hp) - Number(creature(after, id).hp);
export const spent = (state: BattleState) =>
  Number(creature(state, moverId).movementSpentFeet);
export const reacted = (state: BattleState) =>
  [...state.combatants.values()].flatMap(({ combatantId: id, ...rest }) =>
    rest.reactionAvailable ? [] : [id],
  );

export const OGRE_DAMAGE = 2 * DIE + 4;
export const twoOgres = [enemy("ogre"), enemy("ogre", secondId)];
export const bothClubs = [
  [firstId, "Greatclub"],
  [secondId, "Greatclub"],
] as const;

/** The mover casts Fly on itself, which it concentrates on. */
export const withFly = (session: BattleRuntimeSession) => {
  const act = spellAct({ session, spellId: flyUnitId, slotLevel: 3 });
  const [hole] = act.initialHoles;
  if (hole?.kind !== "targetChoice" && hole?.kind !== "spellTargetList")
    throw new Error("Expected Fly's target.");
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        hole.kind === "targetChoice"
          ? knownWillingSpellTargetFill(hole, flyUnitId, moverId, moverId)
          : knownWillingSpellTargetListFill(hole, moverId, flyUnitId, [
              moverId,
            ]),
      ],
    }),
  );
  return battleRuntimeSessionWithState(session, state);
};
export const flier = caster([flyUnitId], 3);
export const aloft = (...enemies: readonly SessionSeed[]) =>
  withFly(battle(mover(flier), ...enemies));

/** The druid's Spike Growth lies where the mover walks. */
export const inSpikeGrowth = (seed: Seed, ...enemies: readonly SessionSeed[]) => {
  const session = battle(druid, mover(seed), ...enemies);
  const act = spellAct({ session, spellId: spikeGrowthUnitId, slotLevel: 2 });
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        spikeGrowthAreaFill(findHole(act.initialHoles, "spellAreaChoice")),
      ],
    }),
  ).state;
  const { state } = requireResolved(
    endTurn({ state: cast, actorId: wizardId }),
  );
  const hazard = creature(state, wizardId).activeEffects.find(
    ({ kind }) => kind === "areaMovementDistanceDamage",
  );
  if (hazard?.kind !== "areaMovementDistanceDamage")
    throw new Error("Expected Spike Growth.");
  const movement: Movement = {
    path: testMovementPath(
      { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
      { distanceFeet: 10 },
    ),
    areaDifficultTerrain: {
      kind: "areaDifficultTerrain",
      sources: [
        {
          kind: "areaMovementDistanceDamage",
          effectRef: hazard.effectRef,
          sourceCombatantId: wizardId,
          sourceProcedureRef: hazard.sourceProcedureRef,
          areaId: spikeGrowthAreaId,
          damageDistanceFeet: movementFeet(5),
        },
      ],
    },
  };
  return { session: battleRuntimeSessionWithState(session, state), movement };
};

