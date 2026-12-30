// Expected numbers: docs/design/battle-execution/experiments/admitted-step-boundary/
// scoped-non-hit/opportunity-attack-fallback/independent-expectations.md, rows 1-9.
import { statBlockId } from "@dnd/shared/game-facts";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import * as spellDamage from "./battle-reducer/spells-damage-fills.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  settleCreatureFallsRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFillWithGroups,
  defaultArmorClassState,
  findAct,
  findHole,
  heightenedStepOfTheWindCarryFillsForTest,
  interruptDecisionFill,
  monksFocusResource,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type {
  BattleCarriedCreaturePlacement,
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  battleAreaId,
  battleTablePositionId,
  combatantId,
  type CombatantId,
} from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import {
  MoveDamageRoute,
  type MoveDamageAnswer,
  type MoveDamageCallee,
  type MoveDamageHost,
} from "./move-damage-deployment.ts";
import { resolveNonHitDamage } from "./non-hit-damage.ts";
import { optionalProperty } from "./optional-property.ts";
import {
  spikeGrowthAreaId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const druid = combatantId("route-druid");
const secondDruid = combatantId("route-second-druid");
const wizard = combatantId("route-wizard");
const ogre = combatantId("route-ogre");
const mover = combatantId("route-mover");
const passenger = combatantId("route-passenger");
const firstArea = spikeGrowthAreaId;
const secondArea = battleAreaId("route-second-spike-growth");
const implementationId = "route/move-damage";
const REFUSED = "The prepared Move damage application was refused.";
const MISSING = "The selected Move damage dependency is unavailable.";

type MovementHole = Extract<BattleHole, { readonly kind: "movement" }>;
type MovementFill = Extract<BattleFill, { readonly kind: "movement" }>;

type Scene = {
  readonly tempHp?: number;
  readonly immune?: true;
  readonly twoAreas?: true;
  /** A Medium creature with 12 HP that the mover holds, or a Monk carries. */
  readonly passenger?: "grappled" | "carried";
};

function casterSeed(id: CombatantId, initiative: number) {
  return characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: null,
    classLevels: [{ className: "druid", level: 3 }],
    d20Statistics: testCharacterD20Statistics({ wis: 16 }),
    spellcasting: wizardSpellcasting({
      className: "druid",
      cantrips: [],
      preparedSpells: [spellRecord(spikeGrowthUnitId)],
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 2 },
      ],
    }),
  });
}

function moverSeed({ tempHp = 0, immune, passenger }: Scene) {
  if (immune) {
    const base = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_ogre"),
    );
    return statBlockCreatureInit({
      combatantId: mover,
      initiative: 10,
      currentHp: 22,
      tempHp,
      statBlock: {
        ...base,
        statBlock: {
          ...base.statBlock,
          immunities: decodeCreatureImmunityDeclarationSync({
            damageTypes: ["piercing"],
          }),
        },
      },
    });
  }
  const focus = monksFocusResource({ usesRemaining: 10 });
  const armor = defaultArmorClassState();
  return characterSeed({
    combatantId: mover,
    displayName: "Mover",
    initiative: 10,
    attack: null,
    classLevels: [
      passenger === "carried"
        ? { className: "monk", level: 10 }
        : { className: "fighter", level: 3 },
    ],
    ...(passenger === "carried"
      ? {
          resources: [focus],
          characterUnitRefs: [supportedBattleUnitRef(focus.unit)],
        }
      : {}),
    d20Statistics: testCharacterD20Statistics({ con: 10, dex: 16 }),
    currentHp: 22,
    maxHp: 22,
    tempHp,
    armorClass: {
      ...armor,
      abilityModifiers: { ...armor.abilityModifiers, dex: abilityModifier(3) },
    },
  });
}

function battle(scene: Scene): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("move-route-matrix"),
    combatants: [
      casterSeed(druid, 20),
      ...(scene.twoAreas ? [casterSeed(secondDruid, 19)] : []),
      characterSeed({
        combatantId: wizard,
        displayName: "Ray Wizard",
        initiative: 15,
        attack: null,
        classLevels: [{ className: "wizard", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ int: 16 }),
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      statBlockCreatureInit({
        combatantId: ogre,
        initiative: 12,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_ogre"),
        ),
      }),
      moverSeed(scene),
      ...(scene.passenger === undefined
        ? []
        : [
            characterSeed({
              combatantId: passenger,
              displayName: "Passenger",
              initiative: 5,
              attack: null,
              classLevels: [{ className: "fighter", level: 1 }],
              currentHp: 12,
              maxHp: 12,
            }),
          ]),
    ],
    ...(scene.passenger === "grappled"
      ? {
          initialHandGrapples: [
            {
              grapplerId: mover,
              targetId: passenger,
              escapeDc: difficultyClass(15),
            },
          ],
        }
      : {}),
  });
}

/** One host at the table: its deployment, and whether every pause is saved and opened again. */
class Table {
  private last: BattleRuntimeTransactionResult | null = null;
  /** The transaction that the runtime left open, also after a refusal. */
  private open: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction;
  } | null = null;
  readonly questions: string[] = [];

  constructor(
    private session: BattleRuntimeSession,
    private readonly callee: MoveDamageCallee | undefined,
    private readonly reopens: boolean,
  ) {}

  private get dependencies() {
    return new Map(
      this.callee === undefined ? [] : [[implementationId, this.callee]],
    );
  }

  /** What the last answer led to. */
  get result(): BattleRuntimeTransactionResult {
    if (this.last === null) throw new Error("Nobody has acted yet.");
    return this.last;
  }

  get state(): BattleState {
    return this.last?.resolution.session.state ?? this.session.state;
  }

  private submit(operation: BattleRuntimeTransactionOperation): void {
    const pending = this.pending();
    this.settle(
      settleBattleRuntimeTransaction({
        session: pending?.session ?? this.session,
        transaction: pending?.transaction ?? null,
        operation,
        ...(this.callee === undefined
          ? {}
          : {
              moveDamageDeployment: {
                implementationId,
                dependencies: this.dependencies,
              },
            }),
      }),
    );
  }

  private settle(result: BattleRuntimeTransactionResult): void {
    this.last = result;
    if (result.tag === "settled") this.session = result.session;
    // A defect hands nothing back, so its host keeps what it had.
    if (result.tag !== "defect")
      this.open =
        result.tag === "settled" || result.transaction === null
          ? null
          : {
              session: result.resolution.session,
              transaction: result.transaction,
            };
    this.questions.push(this.question());
  }

  private pending() {
    if (this.open === null || !this.reopens) return this.open;
    const { session, transaction } = this.open;
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(session, transaction),
    );
    const root = saved.pendingReplay?.operations[0];
    const rootIsMove =
      root?.kind === "ordinarySubject" &&
      root.subject.tag === "runtimeCommand" &&
      root.subject.command === "move";
    // Only the operation that began the Move names the implementation.
    expect(
      saved.pendingReplay?.operations.map((operation) =>
        "moveDamageImplementationId" in operation
          ? operation.moveDamageImplementationId
          : undefined,
      ),
    ).toEqual(
      saved.pendingReplay?.operations.map((_, index) =>
        index === 0 && rootIsMove && this.callee !== undefined
          ? implementationId
          : undefined,
      ),
    );
    if (rootIsMove && this.callee !== undefined)
      expect(restoreBattleRuntimeContinuation(structuredClone(saved))).toEqual(
        Result.fail(MISSING),
      );
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(
        structuredClone(saved),
        undefined,
        undefined,
        this.dependencies,
      ),
    );
    if (restored.transaction === null)
      throw new Error("Expected the restored question.");
    expect(restored.session.state).toEqual(session.state);
    expect(
      battlePendingTransactionEnvelopeForSession(
        restored.transaction,
        restored.session,
      ),
    ).toEqual(battlePendingTransactionEnvelopeForSession(transaction, session));
    return { session: restored.session, transaction: restored.transaction };
  }

  private frontier() {
    if (this.open === null)
      throw new Error(`Expected a question, got ${this.describe()}.`);
    const { frontier } = this.asked(this.open);
    if (frontier.kind === "acts")
      throw new Error("Expected the open question, got the acts.");
    return frontier;
  }

  /** What the last operation itself handed back, which its transaction confirms. */
  private asked({ session, transaction }: NonNullable<typeof this.open>) {
    const { envelope } = this.result.resolution;
    if (this.result.tag === "needsHoles" || this.result.tag === "invalid")
      expect(
        battlePendingTransactionEnvelopeForSession(transaction, session),
      ).toEqual({ tag: "valid", envelope });
    return envelope;
  }

  private describe(): string {
    const { last } = this;
    if (last === null) return "nothing";
    if (last.tag === "defect") return `defect ${last.issue.tag}`;
    return last.resolution.tag === "invalid"
      ? `refused: ${last.resolution.message}`
      : last.tag;
  }

  /** Whose answer is awaited, or how the last operation ended. */
  question(): string {
    return this.last?.tag === "needsHoles" ? this.awaits() : this.describe();
  }

  /** The open question, which a refusal must leave open. */
  awaits(): string {
    const frontier = this.frontier();
    if (frontier.kind === "interruptDecision")
      return `${frontier.trigger}: ${frontier.decisionHole.eligibleResponders.join()}`;
    const [hole] = frontier.holes;
    return "areaMovementDistanceDamage" in hole
      ? `spikes: ${hole.areaMovementDistanceDamage.areaId} ${hole.areaMovementDistanceDamage.targetId}`
      : hole.kind;
  }

  start(subject: BattleSubject, ...fills: BattleFill[]): void {
    this.submit({ kind: "ordinarySubject", subject, fills });
  }

  hole<Kind extends BattleHole["kind"]>(kind: Kind) {
    const frontier = this.frontier();
    if (frontier.kind !== "holes")
      throw new Error(`Expected ${kind}, got ${this.question()}.`);
    return findHole(frontier.holes, kind);
  }

  reply(...fills: BattleFill[]): void {
    const frontier = this.frontier();
    if (frontier.kind !== "holes")
      throw new Error(`Expected a question, got ${this.question()}.`);
    this.submit({
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills,
    });
  }

  private decision() {
    const frontier = this.frontier();
    if (frontier.kind !== "interruptDecision")
      throw new Error(`Expected a Reaction, got ${this.question()}.`);
    return frontier;
  }

  choices(): number {
    return this.decision().choices.length;
  }

  decline(responderId: CombatantId): void {
    this.submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(this.decision().decisionHole, {
        kind: "decline",
        responderId,
      }),
    });
  }

  greatclub(naturalD20: number): void {
    const { choices, decisionHole } = this.decision();
    const [choice] = choices;
    this.submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(decisionHole, {
        kind: "resolve",
        responderId: ogre,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    this.reply(
      attackRollFill(this.hole("attackRoll"), {
        naturalD20,
        total: naturalD20 + 6,
      }),
    );
  }

  roll(...dice: number[]): void {
    this.reply(damageRollFillWithGroups(this.hole("rolledDice"), [dice]));
  }

  releaseRay(): void {
    const { choices, decisionHole } = this.decision();
    const choice = choices.find(
      (candidate) =>
        candidate.kind === "nestedProcedure" &&
        candidate.subject.command === "releaseReadiedSpell",
    );
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "releaseReadiedSpell"
    )
      throw new Error("Expected the Ray offer.");
    this.submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(decisionHole, {
        kind: "resolve",
        responderId: wizard,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    });
    this.reply(
      spellTargetFill(this.hole("targetChoice"), "ray_of_frost", wizard, mover),
    );
    this.reply(
      attackRollFill(this.hole("attackRoll"), { naturalD20: 8, total: 13 }),
    );
    this.roll(3);
  }

  beginMove(): MovementHole {
    const { subject } = findAct(this.session, {
      tag: "runtimeCommand",
      command: "move",
      actorId: mover,
    });
    this.start(subject);
    return this.hole("movement");
  }

  walk(path: Path): void {
    this.reply(pathFill(this.beginMove(), path, this.state));
  }

  /** Answers the movement question that is still open. */
  walkInstead(path: Path): void {
    this.reply(pathFill(this.hole("movement"), path, this.state));
  }

  /** The act and its path in one answer, with no question asked before. */
  walkAtOnce(path: Path): void {
    const { subject, initialHoles } = findAct(this.session, {
      tag: "runtimeCommand",
      command: "move",
      actorId: mover,
    });
    this.start(
      subject,
      pathFill(findHole(initialHoles, "movement"), path, this.state),
    );
  }

  /** A fall reported while something else may be open. */
  reportFall(): void {
    const pending = this.pending();
    this.settle(
      settleCreatureFallsRuntimeTransaction({
        session: pending?.session ?? this.session,
        transaction: pending?.transaction ?? null,
        fallingCreatureId: mover,
        reactionSpellTargetFacts: [],
      }),
    );
  }

  endTurn(actorId: CombatantId): void {
    this.start(
      findAct(this.session, {
        tag: "runtimeCommand",
        command: "endTurn",
        actorId,
      }).subject,
    );
    if (this.result.tag !== "settled") throw new Error(this.describe());
  }

  current(): BattleRuntimeSession {
    return this.session;
  }

  view() {
    const creature = requireCombatant(this.state, mover);
    return {
      hp: Number(creature.hp),
      temp: Number(creature.tempHp),
      spent: Number(creature.movementSpentFeet),
      ogre: requireCombatant(this.state, ogre).reactionAvailable,
      wizard: requireCombatant(this.state, wizard).reactionAvailable,
      rayHeld: this.state.readiedSpells.has(wizard),
    };
  }

  /** What each movement of the settled act cost. */
  costs(): number[] {
    const { resolution } = this.result;
    return resolution.tag === "resolved"
      ? (resolution.movements ?? []).map(({ movementCostFeet }) =>
          Number(movementCostFeet),
        )
      : [];
  }

  /** The open Move as a save, for a test that alters it. */
  save() {
    if (this.open === null) throw new Error("Expected an open Move.");
    const { session, transaction } = this.open;
    return structuredClone(
      Result.getOrThrow(retainBattleRuntimeContinuation(session, transaction)),
    );
  }

  passengerHp(): number {
    return Number(requireCombatant(this.state, passenger).hp);
  }
}

type Path = {
  /** Names the Greatclub, or every melee attack that the Ogre could make. */
  readonly leavesOgre?: "greatclub" | "anyAttack";
  readonly drags?: true;
  /** Feet of the route inside each area. The route is as long as `feet`. */
  readonly feet?: number;
  readonly spikes?: readonly {
    readonly areaId: typeof firstArea;
    readonly feet: number;
  }[];
  readonly carries?: BattleCarriedCreaturePlacement;
};

function pathFill(
  hole: MovementHole,
  {
    leavesOgre,
    drags,
    carries,
    spikes = [{ areaId: firstArea, feet: 5 }],
    feet = 5,
  }: Path,
  state: BattleState,
): MovementFill {
  const terrain = hole.factRequests.find(
    (request) => request.kind === "areaDifficultTerrain",
  );
  const inSpikes = spikes.length > 0;
  const fill = movementFill(hole, {
    path: testMovementPath({
      distanceFeet: feet,
      ...(inSpikes ? { difficultTerrain: "areaDifficultTerrain" } : {}),
      ...(drags ? { draggedGrappledTargetIds: [passenger] } : {}),
    }),
    provokedOpportunityAttacks:
      leavesOgre === undefined
        ? []
        : [
            {
              reactorId: ogre,
              distanceFeet: movementFeet(5),
              ...(leavesOgre === "greatclub"
                ? attackExecutionSelectionForSubjectForTest(
                    statBlockAttackSubjectForTest(
                      state,
                      ogre,
                      "Greatclub",
                      "actions",
                    ),
                  )
                : {}),
            },
          ],
    ...(terrain === undefined || !inSpikes
      ? {}
      : {
          areaDifficultTerrain: {
            ...terrain,
            sources: terrain.sources.flatMap((source) => {
              const inside = spikes.find(
                ({ areaId }) => areaId === source.areaId,
              );
              return inside === undefined ||
                source.kind !== "areaMovementDistanceDamage"
                ? []
                : [
                    {
                      ...source,
                      kind: source.kind,
                      damageDistanceFeet: movementFeet(inside.feet),
                    },
                  ];
            }),
          },
        }),
  });
  if (carries === undefined) return fill;
  const { speedKind, path, provokedOpportunityAttacks } = fill.value;
  return {
    ...fill,
    value: {
      speedKind,
      path,
      provokedOpportunityAttacks,
      ...optionalProperty(
        "areaDifficultTerrain",
        fill.value.areaDifficultTerrain,
      ),
      carriedCreaturePlacement: carries,
    },
  };
}

function castSpikes(
  table: Table,
  actor: CombatantId,
  areaId: typeof firstArea,
): void {
  const cast = spellAct({
    session: table.current(),
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  table.start(
    cast.subject,
    spikeGrowthAreaFill(findHole(cast.initialHoles, "spellAreaChoice"), areaId),
  );
  table.endTurn(actor);
}

/** The mover's turn, with the spikes grown and the Ray held for any damage. */
function seat(
  scene: Scene,
  callee: MoveDamageCallee | undefined,
  reopens = false,
): Table {
  const table = new Table(battle(scene), callee, reopens);
  castSpikes(table, druid, firstArea);
  if (scene.twoAreas) castSpikes(table, secondDruid, secondArea);
  table.start(
    findAct(table.current(), {
      tag: "actionSpell",
      actorId: wizard,
      invocation: cantripSpellInvocationRef(
        "ray_of_frost",
        "spellAttackDamage",
      ),
      mode: { tag: "ready", trigger: "afterDamage" },
    }).subject,
  );
  table.endTurn(wizard);
  table.endTurn(ogre);
  table.questions.length = 0;
  return table;
}

const writer = vi.spyOn(spellDamage, "applyPreparedSlotSpellDamageWithResult");
beforeEach(() => {
  writer.mockClear();
});
/** The callee, with the writes of Spike damage in each of its applications. */
function countingWrites(callee: MoveDamageCallee) {
  const perApplication: number[] = [];
  const counted = vi.fn<MoveDamageCallee>((request, host) =>
    callee(request, {
      ...host,
      applyOnce: (accepted) => {
        const before = spikeWrites();
        const applied = host.applyOnce(accepted);
        perApplication.push(spikeWrites() - before);
        return applied;
      },
    }),
  );
  return { callee: counted, perApplication };
}
const spikeWrites = () =>
  writer.mock.calls.filter(([, , , { damageSourceId }]) =>
    [druid, secondDruid].some((caster) => caster === damageSourceId),
  ).length;

const RAY = `afterDamage: ${wizard}`;
const OGRE = `opportunityAttack: ${ogre}`;
const spikesOn = (target: CombatantId, areaId = firstArea) =>
  `spikes: ${areaId} ${target}`;
const SPIKES = spikesOn(mover);
const untouched = {
  hp: 22,
  temp: 0,
  spent: 0,
  ogre: true,
  wizard: true,
  rayHeld: true,
};
const rayReleased = { wizard: false, rayHeld: false };

type Row = {
  readonly row: string;
  readonly scene?: Scene;
  /** Up to the 2d4 of the spikes. */
  readonly toSpikes: (table: Table) => void;
  readonly before: Partial<typeof untouched>;
  readonly after: Partial<typeof untouched> & { readonly spent: number };
  readonly offersAfterSpikes: 0 | 1;
};

const declined = (table: Table) => {
  table.walk({ leavesOgre: "greatclub" });
  expect(table.question()).toBe(OGRE);
  table.decline(ogre);
};
const struck =
  (naturalD20: number, ...dice: number[]) =>
  (table: Table) => {
    table.walk({ leavesOgre: "greatclub" });
    table.greatclub(naturalD20);
    if (dice.length === 0) return;
    table.roll(...dice);
    expect(table.question()).toBe(RAY);
  };
const spentOgre = (table: Table) => {
  table.walk({ leavesOgre: "greatclub", spikes: [] });
  table.greatclub(6);
  expect(table.question()).toBe("settled");
  table.walk({ spikes: [] });
  expect(table.view()).toEqual({ ...untouched, ogre: false, spent: 10 });
  table.walk({ leavesOgre: "greatclub" });
  // A194: the question names no spent reactor, so this path is not a movement.
  expect(table.question()).toMatch(/^refused: /);
  expect(table.awaits()).toBe("movement");
  expect(table.view()).toEqual({ ...untouched, ogre: false, spent: 10 });
  table.walkInstead({});
};

const COVERED: readonly Row[] = [
  {
    row: "no attack",
    toSpikes: (table) => table.walk({}),
    before: {},
    after: { hp: 18, spent: 10 },
    offersAfterSpikes: 1,
  },
  {
    row: "1. the Ogre declines",
    toSpikes: declined,
    before: {},
    after: { hp: 18, spent: 10 },
    offersAfterSpikes: 1,
  },
  {
    row: "2. the Ogre misses",
    toSpikes: struck(6),
    before: { ogre: false },
    after: { hp: 18, spent: 10, ogre: false },
    offersAfterSpikes: 1,
  },
  {
    row: "3. the Ogre hits, the Ray is ignored",
    toSpikes: (table) => {
      struck(7, 2, 2)(table);
      table.decline(wizard);
    },
    before: { hp: 14, ogre: false },
    after: { hp: 10, spent: 10, ogre: false },
    offersAfterSpikes: 1,
  },
  {
    row: "3. the Ogre hits, the Ray answers it",
    toSpikes: (table) => {
      struck(7, 2, 2)(table);
      table.releaseRay();
    },
    before: { hp: 11, ogre: false, ...rayReleased },
    after: { hp: 7, spent: 10, ogre: false, ...rayReleased },
    offersAfterSpikes: 0,
  },
  {
    row: "3. the spikes drop the mover to 0",
    toSpikes: (table) => {
      struck(7, 8, 8)(table);
      table.decline(wizard);
    },
    before: { hp: 2, ogre: false },
    after: { hp: 0, spent: 10, ogre: false },
    offersAfterSpikes: 1,
  },
  {
    row: "4. the Ogre has no Reaction left when the path is asked",
    toSpikes: spentOgre,
    before: { spent: 10, ogre: false },
    after: { hp: 18, spent: 20, ogre: false },
    offersAfterSpikes: 1,
  },
  {
    row: "4. the Ogre is listed twice and spends its Reaction on the first",
    toSpikes: (table) => {
      table.walk({ leavesOgre: "anyAttack" });
      expect(table.choices()).toBeGreaterThan(1);
      table.greatclub(6);
    },
    before: { ogre: false },
    after: { hp: 18, spent: 10, ogre: false },
    offersAfterSpikes: 1,
  },
  {
    row: "8a. Temporary HP absorb it all",
    scene: { tempHp: 5 },
    toSpikes: (table) => table.walk({}),
    before: { temp: 5 },
    after: { temp: 1, spent: 10 },
    offersAfterSpikes: 1,
  },
  {
    row: "8b. Temporary HP absorb a part",
    scene: { tempHp: 3 },
    toSpikes: declined,
    before: { temp: 3 },
    after: { hp: 21, spent: 10 },
    offersAfterSpikes: 1,
  },
  {
    row: "9. the mover is immune",
    scene: { immune: true, tempHp: 5 },
    toSpikes: (table) => table.walk({}),
    before: { temp: 5 },
    after: { temp: 5, spent: 10 },
    offersAfterSpikes: 0,
  },
  {
    row: "7B. two castings on one ground, the later counts",
    scene: { twoAreas: true },
    toSpikes: (table) => {
      // Both castings have the same centre. One foot of ground is in one area.
      table.walk({
        spikes: [
          { areaId: firstArea, feet: 5 },
          { areaId: secondArea, feet: 5 },
        ],
      });
      expect(table.question()).toMatch(
        /^refused: .*distances cannot exceed the path's/,
      );
      expect(table.awaits()).toBe("movement");
      expect(table.view()).toEqual(untouched);
      table.walkInstead({ spikes: [{ areaId: secondArea, feet: 5 }] });
    },
    before: {},
    after: { hp: 18, spent: 10 },
    offersAfterSpikes: 1,
  },
];

const pauses = [
  { pauses: "directly", reopens: false },
  { pauses: "restored at each pause", reopens: true },
];
const each = COVERED.flatMap((row) =>
  pauses.map((pause) => ({ ...row, ...pause })),
);

function rollSpikes(table: Table, row: Row): void {
  row.toSpikes(table);
  expect(table.question()).toBe(
    row.scene?.twoAreas ? spikesOn(mover, secondArea) : SPIKES,
  );
  expect(table.view()).toEqual({ ...untouched, ...row.before });
  table.roll(2, 2);
}

describe("a Move given to a selected implementation", () => {
  test.for(each)("$row, $pauses: the callee applies the damage", (row) => {
    const { callee, perApplication } = countingWrites(resolveNonHitDamage);
    const table = seat(row.scene ?? {}, callee, row.reopens);
    rollSpikes(table, row);
    expect(callee).toHaveBeenCalled();
    // One application for each evaluation, one write in each, none outside.
    expect(perApplication).toEqual(callee.mock.calls.map(() => 1));
    expect(spikeWrites()).toBe(perApplication.length);
    expect(table.view()).toEqual({ ...untouched, ...row.after });
    expect(table.question()).toBe(row.offersAfterSpikes ? RAY : "settled");
    if (row.offersAfterSpikes) table.decline(wizard);
    expect(table.question()).toBe("settled");
    expect(table.view()).toEqual({ ...untouched, ...row.after });
  });

  test.for(each)("$row, $pauses: a refusal stays a refusal", (row) => {
    const callee = vi.fn<MoveDamageCallee>(() => ({ tag: "rejected" }));
    const table = seat(row.scene ?? {}, callee, row.reopens);
    rollSpikes(table, row);
    expect({ question: table.question(), ...table.view() }).toEqual({
      question: `refused: ${REFUSED}`,
      ...untouched,
      ...row.before,
    });
    expect(callee).toHaveBeenCalled();
    expect(table.awaits()).toBe(
      row.scene?.twoAreas ? spikesOn(mover, secondArea) : SPIKES,
    );
    // Every write of Spike damage would be this runtime's own: none may exist,
    // in the game or in any restore of it, whatever entry the writer is behind.
    expect(spikeWrites()).toBe(0);
  });

  test.for(each)("$row, $pauses: the refused roll is taken later", (row) => {
    let accepts = false;
    const { callee, perApplication } = countingWrites((request, host) =>
      accepts ? resolveNonHitDamage(request, host) : { tag: "rejected" },
    );
    const table = seat(row.scene ?? {}, callee, row.reopens);
    rollSpikes(table, row);
    expect(table.question()).toBe(`refused: ${REFUSED}`);
    expect(perApplication).toEqual([]);
    accepts = true;
    table.roll(2, 2);
    expect(new Set(perApplication)).toEqual(new Set([1]));
    expect(spikeWrites()).toBe(perApplication.length);
    expect(table.view()).toEqual({ ...untouched, ...row.after });
    if (row.offersAfterSpikes) {
      expect(table.question()).toBe(RAY);
      table.decline(wizard);
    }
    expect(table.question()).toBe("settled");
    expect(table.view()).toEqual({ ...untouched, ...row.after });
    expect(table.costs()).toEqual([row.after.spent - (row.before.spent ?? 0)]);
  });

  test.for(each)("$row, $pauses: native play is the same", (row) => {
    const table = seat(row.scene ?? {}, undefined, row.reopens);
    rollSpikes(table, row);
    expect(table.view()).toEqual({ ...untouched, ...row.after });
    expect(table.question()).toBe(row.offersAfterSpikes ? RAY : "settled");
  });

  test.for(
    pauses.flatMap((pause) => [
      { ...pause, outcome: "ordinaryDamage" as const, hp: 0 },
      { ...pause, outcome: "knockOut" as const, hp: 1 },
    ]),
  )("5. the Ogre drops the mover, $outcome, $pauses", (row) => {
    const callee = vi.fn<MoveDamageCallee>(() => ({ tag: "rejected" }));
    const table = seat({}, callee, row.reopens);
    table.walk({ leavesOgre: "greatclub" });
    table.greatclub(20);
    table.roll(5, 5, 4, 4);
    table.reply(
      attackDamageDispositionFill(table.hole("attackDamageDisposition"), {
        kind: row.outcome,
      }),
    );
    expect(table.question()).toBe(RAY);
    table.decline(wizard);
    expect(table.question()).toBe("settled");
    expect(table.view()).toEqual({ ...untouched, hp: row.hp, ogre: false });
    expect(callee).not.toHaveBeenCalled();
    expect(table.questions.filter((asked) => asked === SPIKES)).toEqual([]);
  });
});

type HostedDamage = Parameters<MoveDamageHost["respondToDamage"]>[0];

/** What an implementation could pass off as the host's own. */
function forgedResult(state: BattleState): MoveDamageAnswer {
  // Cast justification: the type refuses a forged answer. The test needs one to
  // see that the host refuses it as well.
  const forged: unknown = {
    tag: "resolved",
    state,
    snapshot: snapshotBattle(state),
  };
  return forged as MoveDamageAnswer;
}

type Fault = (
  request: Parameters<MoveDamageCallee>[0],
  host: MoveDamageHost,
  state: BattleState,
) => ReturnType<MoveDamageCallee>;

/** Applies the damage, then lets the fault finish it. */
const afterApplying =
  (
    finish: (
      applied: HostedDamage,
      host: MoveDamageHost,
      state: BattleState,
    ) => MoveDamageAnswer,
  ): Fault =>
  (request, host, state) => {
    const applied = host.applyOnce(request);
    return applied === undefined
      ? { tag: "rejected" }
      : { tag: "resolved", result: finish(applied, host, state) };
  };

/** What a defective implementation does with the host's prepared damage. */
const DEFECTIVE: readonly { readonly fault: string; readonly callee: Fault }[] =
  [
    {
      fault: "reports success and applies nothing",
      callee: (_request, _host, state) => ({
        tag: "resolved",
        result: forgedResult(state),
      }),
    },
    {
      fault: "applies the damage and reports another result",
      callee: afterApplying((_applied, _host, state) => forgedResult(state)),
    },
    {
      fault: "takes the host's result and reports another",
      callee: afterApplying((applied, host, state) => {
        host.respondToDamage(applied);
        return forgedResult(state);
      }),
    },
    {
      fault: "asks the host to finish damage that it never applied",
      callee: (request, host, state) => ({
        tag: "resolved",
        result: host.respondToDamage({
          state,
          receipt: { ...request, hpLoss: request.amount },
        }),
      }),
    },
    {
      fault: "finishes a copy with another state",
      callee: afterApplying((applied, host, state) =>
        host.withoutResponse({ ...applied, state }),
      ),
    },
    {
      fault: "puts another state into the applied damage",
      callee: afterApplying((applied, host, state) =>
        host.respondToDamage(Object.assign(applied, { state })),
      ),
    },
    {
      fault: "writes 0 into the receipt, so that nobody is offered a Reaction",
      callee: afterApplying((applied, host) => {
        Object.assign(applied.receipt, { amount: 0, hpLoss: 0 });
        return host.withoutResponse(applied);
      }),
    },
    {
      fault: "writes another target into the request",
      callee: (request, host) => {
        Object.assign(request, { targetId: ogre });
        return resolveNonHitDamage(request, host);
      },
    },
    {
      fault: "names another target",
      callee: (request, host) =>
        resolveNonHitDamage({ ...request, targetId: ogre }, host),
    },
    {
      fault: "applies the damage and then refuses",
      callee: (request, host) => {
        host.applyOnce(request);
        return { tag: "rejected" };
      },
    },
  ];

// SRD 5.2.1 spells.md "Combining Spell Effects": of two castings on one ground
// the most recent counts. The Runtime keeps no positions, so it cannot see that
// two areas share ground. It holds a foot to one area and takes the table's word
// for which. Naming the earlier casting here would be the table's mistake.
test.for([firstArea, secondArea])(
  "7B. the table, not the Runtime, says that shared ground counts as %s",
  (areaId) => {
    const table = seat({ twoAreas: true }, resolveNonHitDamage);
    table.walk({ spikes: [{ areaId, feet: 5 }] });
    expect(table.question()).toBe(spikesOn(mover, areaId));
    table.roll(2, 2);
    expect(table.view()).toEqual({ ...untouched, hp: 18, spent: 10 });
  },
);

describe("a saved Move whose implementation is named in the wrong place", () => {
  const WRONG_PLACE =
    "Only the operation that begins a Move can name its damage implementation.";
  type Saved = ReturnType<Table["save"]>;
  const naming = (saved: Saved, named: (index: number) => boolean): Saved => {
    if (saved.pendingReplay === null) throw new Error("Expected a replay.");
    const [root, ...later] = saved.pendingReplay.operations;
    const place = <Operation extends typeof root>(
      { moveDamageImplementationId: _named, ...operation }: Operation,
      index: number,
    ) =>
      named(index)
        ? { ...operation, moveDamageImplementationId: implementationId }
        : operation;
    // Cast justification: only the place of the name changes. The spread loses
    // which kind of operation carries it.
    const misnamed: unknown = [
      place(root, 0),
      ...later.map((operation, index) => place(operation, index + 1)),
    ];
    const operations = misnamed as typeof saved.pendingReplay.operations;
    return { ...saved, pendingReplay: { ...saved.pendingReplay, operations } };
  };
  const restore = (saved: Saved) => {
    const callee = vi.fn<MoveDamageCallee>(resolveNonHitDamage);
    writer.mockClear();
    const restored = restoreBattleRuntimeContinuation(
      saved,
      undefined,
      undefined,
      new Map([[implementationId, callee]]),
    );
    return { restored, callee };
  };

  test.for([
    { where: "a later operation only", named: (index: number) => index === 1 },
    { where: "the root and a later one", named: (index: number) => index <= 1 },
  ])("$where: refused before anything is replayed", ({ named }) => {
    const table = seat({}, resolveNonHitDamage);
    declined(table);
    table.roll(2, 2);
    const saved = table.save();
    expect(
      Result.isSuccess(restore(naming(saved, (i) => i === 0)).restored),
    ).toBe(true);
    const { restored, callee } = restore(naming(saved, named));
    expect(restored).toEqual(Result.fail(WRONG_PLACE));
    expect(callee).not.toHaveBeenCalled();
    expect(writer).not.toHaveBeenCalled();
  });

  test("a root that is no Move: refused before anything is replayed", () => {
    const table = seat({}, undefined);
    table.start(
      findAct(table.current(), {
        tag: "action",
        action: "ready",
        actorId: mover,
      }).subject,
    );
    expect(table.awaits()).toBe("readyDeclaration");
    const { restored } = restore(naming(table.save(), (index) => index === 0));
    expect(restored).toEqual(Result.fail(WRONG_PLACE));
  });
});

describe("an implementation that breaks its contract", () => {
  test.for(DEFECTIVE)("$fault: refused, nothing changed", ({ callee }) => {
    const table = seat({}, (request, host) =>
      callee(request, host, table.state),
    );
    table.walk({});
    expect(table.question()).toBe(SPIKES);
    table.roll(2, 2);
    expect(table.question()).toBe(`refused: ${REFUSED}`);
    expect(table.view()).toEqual(untouched);
    expect(table.awaits()).toBe(SPIKES);
  });

  test("a result rewritten in place does not reach the battle", () => {
    const table = seat({}, (request, host) =>
      afterApplying((applied, given, state) =>
        Object.assign(given.respondToDamage(applied), forgedResult(state)),
      )(request, host, table.state),
    );
    table.walk({});
    table.roll(2, 2);
    expect(table.view()).toEqual({ ...untouched, hp: 18, spent: 10 });
    expect(table.question()).toBe(RAY);
  });

  test("a state rewritten in place does not reach the battle", () => {
    const table = seat({}, (request, host) =>
      afterApplying((applied, given) => {
        // Cast justification: a Map is a Map, whatever its type lets one do.
        (applied.state.combatants as Map<unknown, unknown>).clear();
        return given.respondToDamage(applied);
      })(request, host, table.state),
    );
    table.walk({});
    table.roll(2, 2);
    expect(table.view()).toEqual({ ...untouched, hp: 18, spent: 10 });
    expect(table.question()).toBe(RAY);
  });

  test("a route cannot be built from another", () => {
    const spread = { ...MoveDamageRoute.native };
    // @ts-expect-error -- Only the binding function builds a route.
    const route: MoveDamageRoute = spread;
    expect(route).not.toBeInstanceOf(MoveDamageRoute);
    expect(route.selected).toBeUndefined();
  });

  test("a second application of one damage is refused, the first stands", () => {
    const again = vi.fn();
    const table = seat({}, (request, host) =>
      resolveNonHitDamage(request, {
        ...host,
        applyOnce: (accepted) => {
          const applied = host.applyOnce(accepted);
          again(host.applyOnce(accepted));
          return applied;
        },
      }),
    );
    table.walk({});
    table.roll(2, 2);
    expect(again).toHaveBeenCalled();
    expect(new Set(again.mock.calls.flat())).toEqual(new Set([undefined]));
    expect(table.view()).toEqual({ ...untouched, hp: 18, spent: 10 });
    expect(table.question()).toBe(RAY);
  });
});

const NOT_COVERED =
  "refused: This path is refused: the selected Move damage implementation cannot take all of its damage.";

const UNCOVERED: readonly {
  readonly row: string;
  readonly scene: Scene;
  readonly path: Path;
}[] = [
  {
    row: "6. drags a creature through the spikes",
    scene: { passenger: "grappled" },
    path: { drags: true },
  },
  {
    row: "7A. crosses two areas in turn",
    scene: { twoAreas: true },
    path: {
      feet: 10,
      spikes: [
        { areaId: firstArea, feet: 5 },
        { areaId: secondArea, feet: 5 },
      ],
    },
  },
];

describe("a Move that the selected implementation cannot take", () => {
  test.for(
    UNCOVERED.flatMap((row) =>
      pauses.flatMap((pause) =>
        [false, true].map((leavesOgre) => ({
          ...row,
          ...pause,
          leavesOgre,
          ogreNear: leavesOgre ? "leaving the Ogre" : "alone",
        })),
      ),
    ),
  )(
    "$row, $ogreNear, $pauses: refused at the path, then another path is taken",
    ({ scene, path, reopens, leavesOgre }) => {
      const callee = vi.fn<MoveDamageCallee>(resolveNonHitDamage);
      const table = seat(scene, callee, reopens);
      table.walk({
        ...path,
        ...(leavesOgre ? { leavesOgre: "greatclub" as const } : {}),
      });
      expect(table.question()).toBe(NOT_COVERED);
      expect(table.awaits()).toBe("movement");
      expect(table.view()).toEqual(untouched);
      if (scene.passenger) expect(table.passengerHp()).toBe(12);
      expect(table.questions).not.toContain(OGRE);
      expect(callee).not.toHaveBeenCalled();
      table.walkInstead({});
      expect(table.question()).toBe(SPIKES);
      table.roll(2, 2);
      expect(table.view()).toEqual({ ...untouched, hp: 18, spent: 10 });
      table.decline(wizard);
      expect(table.question()).toBe("settled");
    },
  );

  test.for(UNCOVERED)("$row, act and path at once: the same", (row) => {
    const table = seat(row.scene, resolveNonHitDamage);
    table.walkAtOnce(row.path);
    expect(table.question()).toBe(NOT_COVERED);
    expect(table.awaits()).toBe("movement");
    expect(table.view()).toEqual(untouched);
    table.walkInstead({ spikes: [] });
    expect(table.question()).toBe("settled");
    expect(table.view()).toEqual({ ...untouched, spent: 5 });
  });

  test.for(pauses)(
    "$pauses: such a path sent to a later question is a wrong answer there",
    ({ reopens }) => {
      const table = seat({ twoAreas: true }, resolveNonHitDamage, reopens);
      const hole = table.beginMove();
      const twoAreas = pathFill(
        hole,
        {
          feet: 10,
          spikes: [
            { areaId: firstArea, feet: 5 },
            { areaId: secondArea, feet: 5 },
          ],
        },
        table.state,
      );
      table.walkInstead({ leavesOgre: "greatclub" });
      table.decline(ogre);
      expect(table.awaits()).toBe(SPIKES);
      table.reply(twoAreas);
      expect(table.question()).toMatch(/^refused: /);
      expect(table.question()).not.toBe(NOT_COVERED);
      expect(table.awaits()).toBe(SPIKES);
      expect(table.view()).toEqual(untouched);
      table.roll(2, 2);
      expect(table.view()).toEqual({ ...untouched, hp: 18, spent: 10 });
    },
  );

  test("an operation that a pinned Move does not admit leaves it open", () => {
    const table = seat({}, resolveNonHitDamage);
    table.walk({ leavesOgre: "greatclub" });
    table.reportFall();
    expect(table.question()).toMatch(/^refused: /);
    expect(table.awaits()).toBe(OGRE);
    table.decline(ogre);
    expect(table.awaits()).toBe(SPIKES);
  });
});

describe("a Monk that carries a creature", () => {
  function carrying(callee: MoveDamageCallee, reopens: boolean) {
    const table = seat({ passenger: "carried" }, callee, reopens);
    const session = table.current();
    const focus = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "monkFocusOption" &&
        subject.actorId === mover &&
        subject.option === "stepOfTheWind" &&
        subject.mode === "focusDisengageDash" &&
        subject.speedKind === "walk",
    );
    if (focus?.subject.tag !== "monkFocusOption")
      throw new Error("Expected the paid Step of the Wind.");
    table.start(
      focus.subject,
      ...heightenedStepOfTheWindCarryFillsForTest(
        { state: session.state, subject: focus.subject },
        passenger,
      ),
    );
    expect(table.question()).toBe("settled");
    const { procedureRef } = focus.subject;
    return {
      table,
      placement: {
        combatantId: passenger,
        sourceProcedureRef: procedureRef,
        destinationId: battleTablePositionId("route-carried-destination"),
      },
    };
  }

  test.for(
    pauses.flatMap((pause) => [
      { ...pause, passes: "through the spikes" },
      { ...pause, passes: "beside the spikes" },
    ]),
  )(
    "$pauses, the carried creature $passes: refused, then carried on clear ground",
    ({ reopens, passes }) => {
      const callee = vi.fn<MoveDamageCallee>(resolveNonHitDamage);
      const { table, placement } = carrying(callee, reopens);
      const hole = table.beginMove();
      const [source] = (
        pathFill(hole, {}, table.state).value.areaDifficultTerrain?.sources ??
        []
      ).filter((crossed) => crossed.kind === "areaMovementDistanceDamage");
      if (source === undefined) throw new Error("Expected the spikes.");
      const areaCrossing =
        passes === "through the spikes"
          ? {
              kind: "movementDistanceDamage" as const,
              sources: [source] as const,
            }
          : "none";
      table.reply(
        pathFill(
          hole,
          { carries: { ...placement, areaCrossing } },
          table.state,
        ),
      );
      expect(table.question()).toBe(NOT_COVERED);
      expect(table.awaits()).toBe("movement");
      expect(table.view()).toMatchObject({ hp: 22, spent: 0 });
      expect(table.passengerHp()).toBe(12);
      expect(callee).not.toHaveBeenCalled();
      table.walkInstead({
        spikes: [],
        carries: { ...placement, areaCrossing: "none" },
      });
      expect(table.question()).toBe("settled");
      expect(table.view()).toMatchObject({ hp: 22, spent: 5 });
    },
  );
});
