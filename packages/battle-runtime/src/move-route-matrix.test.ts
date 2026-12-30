// Expected numbers: docs/design/battle-execution/experiments/admitted-step-boundary/
// scoped-non-hit/opportunity-attack-fallback/independent-expectations.md, rows 1-9.
import { statBlockId } from "@dnd/shared/game-facts";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { describe, expect, test, vi } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { resolveRoutedBattleRuntimeSubject } from "./battle-session-execution.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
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
  bindMoveDamageRoute,
  type MoveDamageCallee,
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
    const result = settleBattleRuntimeTransaction({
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
    });
    this.last = result;
    if (result.tag === "settled") this.session = result.session;
    this.questions.push(this.question());
  }

  private pending() {
    if (this.last?.tag !== "needsHoles") return null;
    const { transaction, resolution } = this.last;
    if (!this.reopens) return { session: resolution.session, transaction };
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(resolution.session, transaction),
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
    expect(restored.session.state).toEqual(resolution.session.state);
    expect(
      battlePendingTransactionEnvelopeForSession(
        restored.transaction,
        restored.session,
      ),
    ).toEqual({ tag: "valid", envelope: resolution.envelope });
    return { session: restored.session, transaction: restored.transaction };
  }

  private frontier() {
    if (this.last?.tag !== "needsHoles")
      throw new Error(`Expected a question, got ${this.describe()}.`);
    return this.last.resolution.envelope.frontier;
  }

  private describe(): string {
    const { last } = this;
    if (last === null) return "nothing";
    if (last.tag === "defect") return `defect ${last.issue.tag}`;
    return last.resolution.tag === "invalid"
      ? `refused: ${last.resolution.message}`
      : last.tag;
  }

  /** Whose answer is awaited, or how the operation ended. */
  question(): string {
    if (this.last?.tag !== "needsHoles") return this.describe();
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
  readonly after: Partial<typeof untouched>;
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
  expect(table.view()).toEqual({ ...untouched, ogre: false, spent: 10 });
  table.walk({});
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
    toSpikes: (table) =>
      table.walk({
        spikes: [{ areaId: secondArea, feet: 5 }],
      }),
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
    const callee = vi.fn<MoveDamageCallee>(resolveNonHitDamage);
    const table = seat(row.scene ?? {}, callee, row.reopens);
    rollSpikes(table, row);
    expect(callee).toHaveBeenCalled();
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

/** What a defective implementation does with the host's prepared damage. */
const DEFECTIVE: readonly {
  readonly fault: string;
  readonly callee: (state: () => BattleState) => MoveDamageCallee;
}[] = [
  {
    fault: "reports success and applies nothing",
    callee: (state) => () => ({ tag: "resolved", result: settled(state()) }),
  },
  {
    fault: "applies the damage and reports another result",
    callee: (state) => (request, host) => {
      host.applyOnce(request);
      return { tag: "resolved", result: settled(state()) };
    },
  },
  {
    fault: "takes the host's result and reports another",
    callee: (state) => (request, host) => {
      const applied = host.applyOnce(request);
      if (applied !== undefined) host.respondToDamage(applied);
      return { tag: "resolved", result: settled(state()) };
    },
  },
  {
    fault: "asks the host to finish damage that it never applied",
    callee: (state) => (request, host) => ({
      tag: "resolved",
      result: host.respondToDamage({
        state: state(),
        receipt: { ...request, hpLoss: request.amount },
      }),
    }),
  },
  {
    fault: "finishes an altered copy of the applied damage",
    callee: (state) => (request, host) => {
      const applied = host.applyOnce(request);
      if (applied === undefined) return { tag: "rejected" };
      return {
        tag: "resolved",
        result: host.withoutResponse({ ...applied, state: state() }),
      };
    },
  },
  {
    fault: "names another target",
    callee: () => (request, host) =>
      resolveNonHitDamage({ ...request, targetId: ogre }, host),
  },
  {
    fault: "applies the damage and then refuses",
    callee: () => (request, host) => {
      host.applyOnce(request);
      return { tag: "rejected" };
    },
  },
];

function settled(state: BattleState) {
  return { tag: "resolved" as const, state, snapshot: snapshotBattle(state) };
}

describe("an implementation that breaks its contract", () => {
  test.for(DEFECTIVE)("$fault: refused, nothing changed", ({ callee }) => {
    const table = seat({}, (request, host) =>
      callee(() => table.state)(request, host),
    );
    table.walk({});
    expect(table.question()).toBe(SPIKES);
    table.roll(2, 2);
    expect(table.question()).toBe(`refused: ${REFUSED}`);
    expect(table.view()).toEqual(untouched);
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

const NOT_COVERED = "defect selectedMoveDamageNotCovered";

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
      expect(table.view()).toEqual(untouched);
      if (scene.passenger) expect(table.passengerHp()).toBe(12);
      expect(table.questions).not.toContain(OGRE);
      expect(callee).not.toHaveBeenCalled();
      table.walk({ spikes: [] });
      expect(table.question()).toBe("settled");
      expect(table.view()).toEqual({ ...untouched, spent: 5 });
    },
  );
});

test("a selected route never applies the damage of two areas, asked past the path", () => {
  const start = seat({ twoAreas: true }, undefined).current();
  const table = new Table(start, undefined, false);
  const hole = table.beginMove();
  const { subject } = findAct(start, {
    tag: "runtimeCommand",
    command: "move",
    actorId: mover,
  });
  const path = pathFill(
    hole,
    {
      feet: 10,
      spikes: [
        { areaId: firstArea, feet: 5 },
        { areaId: secondArea, feet: 5 },
      ],
    },
    start.state,
  );
  table.reply(path);
  const first = damageRollFillWithGroups(table.hole("rolledDice"), [[2, 2]]);
  table.reply(first);
  const second = damageRollFillWithGroups(table.hole("rolledDice"), [[1, 2]]);
  const callee = vi.fn<MoveDamageCallee>(resolveNonHitDamage);
  const result = resolveRoutedBattleRuntimeSubject({
    session: start,
    subject,
    fills: [path, first, second],
    moveDamageRoute: Result.getOrThrow(
      bindMoveDamageRoute(
        implementationId,
        new Map([[implementationId, callee]]),
      ),
    ),
  });
  expect(result).toMatchObject({ tag: "invalid", message: REFUSED });
  expect(callee).not.toHaveBeenCalled();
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
      expect(table.view()).toMatchObject({ hp: 22, spent: 0 });
      expect(table.passengerHp()).toBe(12);
      expect(callee).not.toHaveBeenCalled();
      table.walk({
        spikes: [],
        carries: { ...placement, areaCrossing: "none" },
      });
      expect(table.question()).toBe("settled");
      expect(table.view()).toMatchObject({ hp: 22, spent: 5 });
    },
  );
});
