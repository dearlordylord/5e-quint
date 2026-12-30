// Expected numbers, by hand. The mover has 22 HP and AC 13. The spikes deal
// 2 + 2, the Ogre's Greatclub 2 + 2 + 4, each Ray 3. A Ray rolls 13: it hits AC
// 13 and misses AC 18, which Shield gives ("a +5 bonus to AC, including against
// the triggering attack", .references/srd-5.2.1/spells.md, Shield).
import { statBlockId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import * as nativeRelease from "./battle-reducer/readied-release.ts";
import { invalidResult } from "./battle-reducer/result-helpers.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFillWithGroups,
  defaultArmorClassState,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
  testCharacterD20Statistics,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import {
  spikeGrowthAreaId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  movementHazardTerrainAsAsked,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const druid = combatantId("release-druid");
const firstRay = combatantId("release-first-ray");
const secondRay = combatantId("release-second-ray");
const ogre = combatantId("release-ogre");
const mover = combatantId("release-mover");
const implementationId = "selected-release/ray";
const REFUSED = "The selected release refuses.";

type Implementation = BattleProcedureRoute["resolve"];
type Decision = Extract<BattleFill, { readonly kind: "interruptDecision" }>;

function releaseOf({ input }: Parameters<Implementation>[0]) {
  const { subject } = input;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the release of a readied spell.");
  return { ...input, subject };
}

const native = vi.spyOn(nativeRelease, "resolveReleaseReadiedSpellCommand");
/** Native releases that an implementation made itself. */
let owned = 0;
beforeEach(() => {
  native.mockClear();
  owned = 0;
});
afterAll(() => {
  native.mockRestore();
});
/** Native releases that nobody selected. */
const replacements = () => native.mock.calls.length - owned;

/** Waits for each Reaction window by itself. */
const waits: Implementation = (admitted) =>
  resolveCoreReadiedSpell(releaseOf(admitted), admitted.interruptRouteOptions);

/** Leaves the runtime to replay the release once a Reaction window has closed. */
const replayed: Implementation = (admitted) => {
  owned += 1;
  const occurrence = admitted.interruptRouteOptions.handledInterruptOccurrence;
  return nativeRelease.resolveReleaseReadiedSpellCommand(
    releaseOf(admitted),
    occurrence === undefined
      ? {}
      : {
          replayingInterruptedProcedure: true,
          handledInterruptTrigger: occurrence.trigger,
        },
  );
};

/** An implementation that can be told to refuse whatever it is asked. */
function switchable(implementation: Implementation) {
  const told = { refuses: false, calls: 0 };
  const resolve: Implementation = (admitted) => {
    told.calls += 1;
    return told.refuses
      ? invalidResult(admitted.input.state, "invalidFill", REFUSED)
      : implementation(admitted);
  };
  return { told, resolve };
}
type Selected = ReturnType<typeof switchable>;

function raySeed(id: CombatantId, initiative: number) {
  return characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: null,
    classLevels: [{ className: "wizard", level: 1 }],
    d20Statistics: testCharacterD20Statistics({ int: 16 }),
    spellcasting: wizardSpellcasting({
      cantrips: [spellRecord("ray_of_frost")],
      preparedSpells: [],
      spellSlots: [{ spellLevel: 1, count: 2 }],
    }),
  });
}

function battle(): BattleRuntimeSession {
  const armor = defaultArmorClassState();
  return startBattleSessionRight({
    battleId: battleId("selected-release-route"),
    combatants: [
      characterSeed({
        combatantId: druid,
        displayName: "Druid",
        initiative: 20,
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
      }),
      raySeed(firstRay, 15),
      raySeed(secondRay, 14),
      statBlockCreatureInit({
        combatantId: ogre,
        initiative: 12,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_ogre"),
        ),
      }),
      characterSeed({
        combatantId: mover,
        displayName: "Mover",
        initiative: 10,
        attack: null,
        classLevels: [{ className: "wizard", level: 3 }],
        d20Statistics: testCharacterD20Statistics({ con: 10, dex: 16 }),
        currentHp: 22,
        maxHp: 22,
        armorClass: {
          ...armor,
          abilityModifiers: {
            ...armor.abilityModifiers,
            dex: abilityModifier(3),
          },
        },
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("shield")],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
    ],
  });
}

/** One host at the table. */
class Table {
  /** Whether it saves the open question and opens it again before it answers. */
  reopens = false;
  private last: BattleRuntimeTransactionResult | null = null;
  private open: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction;
  } | null = null;

  constructor(
    private session: BattleRuntimeSession,
    private readonly selected: Selected | undefined,
  ) {}

  current(): BattleRuntimeSession {
    return this.open?.session ?? this.session;
  }

  private submit(operation: BattleRuntimeTransactionOperation): void {
    if (this.reopens) this.reopen();
    const { open, selected } = this;
    const result = settleBattleRuntimeTransaction({
      session: open?.session ?? this.session,
      transaction: open?.transaction ?? null,
      operation,
      ...(selected === undefined
        ? {}
        : {
            interruptProcedureDeployment: {
              selectOfferedInterruptProcedure: (subject) =>
                subject.tag === "runtimeCommand" &&
                subject.command === "releaseReadiedSpell"
                  ? implementationId
                  : undefined,
              dependencies: new Map([[implementationId, selected.resolve]]),
            },
          }),
    });
    this.last = result;
    // A defect hands nothing back, so the host keeps what it had.
    if (result.tag === "defect") return;
    if (result.tag === "settled") {
      this.session = result.session;
      this.open = null;
      return;
    }
    this.open =
      result.transaction === null
        ? null
        : {
            session: result.resolution.session,
            transaction: result.transaction,
          };
  }

  /** The open question as a save that another host opens. */
  restore(selected: Selected | null = this.selected ?? null) {
    if (this.open === null) throw new Error("Expected an open question.");
    const { session, transaction } = this.open;
    return restoreBattleRuntimeContinuation(
      structuredClone(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        ),
      ),
      undefined,
      new Map(selected === null ? [] : [[implementationId, selected.resolve]]),
    );
  }

  private reopen(): void {
    if (this.open === null) return;
    const { session } = this.open;
    // The save is opened by an implementation that took these answers before.
    const refuses = this.selected?.told.refuses ?? false;
    if (this.selected !== undefined) this.selected.told.refuses = false;
    const restored = Result.getOrThrow(this.restore());
    if (this.selected !== undefined) this.selected.told.refuses = refuses;
    if (restored.transaction === null)
      throw new Error("Expected the restored question.");
    expect(restored.session.state).toEqual(session.state);
    this.open = {
      session: restored.session,
      transaction: restored.transaction,
    };
  }

  private frontier() {
    if (this.open === null || this.last === null)
      throw new Error(`Expected a question, got ${this.outcome()}.`);
    const { frontier } = this.last.resolution.envelope;
    if (frontier.kind === "acts") throw new Error("Expected a question.");
    return frontier;
  }

  /** How the last answer was taken. */
  outcome(): string {
    const { last } = this;
    if (last === null) return "nothing";
    if (last.resolution.tag === "invalid")
      return `refused: ${last.resolution.message}`;
    return last.tag === "needsHoles" ? this.asks() : last.tag;
  }

  /** The question that is open, also after a refusal. */
  asks(): string {
    const frontier = this.frontier();
    return frontier.kind === "interruptDecision"
      ? `${frontier.trigger}: ${frontier.decisionHole.eligibleResponders.join()}`
      : `${frontier.holes[0].kind}`;
  }

  start(subject: BattleSubject, ...fills: BattleFill[]): void {
    this.submit({ kind: "ordinarySubject", subject, fills });
  }

  hole<Kind extends BattleHole["kind"]>(kind: Kind) {
    const frontier = this.frontier();
    if (frontier.kind !== "holes")
      throw new Error(`Expected ${kind}, got ${this.outcome()}.`);
    return findHole(frontier.holes, kind);
  }

  reply(...fills: BattleFill[]): void {
    const frontier = this.frontier();
    if (frontier.kind !== "holes")
      throw new Error(`Expected a question, got ${this.outcome()}.`);
    this.submit({
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills,
    });
  }

  private decide(
    choose: (decision: ReturnType<Table["decision"]>) => Decision["value"],
  ): void {
    const decision = this.decision();
    this.submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, choose(decision)),
    });
  }

  private decision() {
    const frontier = this.frontier();
    if (frontier.kind !== "interruptDecision")
      throw new Error(`Expected a Reaction, got ${this.outcome()}.`);
    return frontier;
  }

  decline(responderId: CombatantId): void {
    this.decide(() => ({ kind: "decline", responderId }));
  }

  /** Takes a Reaction spell that is offered: a held Ray, or Shield. */
  react(
    responderId: CombatantId,
    kind: "releaseReadiedSpell" | "castTriggeredReactionSpell",
  ): void {
    this.decide(({ choices }) => {
      const offer = choices.find(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === kind &&
          (choice.subject.command !== "releaseReadiedSpell" ||
            choice.subject.readiedSpellCasterId === responderId),
      );
      if (
        offer?.kind !== "nestedProcedure" ||
        offer.subject.command !== kind ||
        !("procedureRef" in offer.subject)
      )
        throw new Error(`Expected ${kind} for ${responderId}.`);
      return {
        kind: "resolve",
        responderId,
        choice: {
          kind,
          procedureRef: offer.subject.procedureRef,
          fills: [],
        },
      };
    });
  }

  greatclub(naturalD20: number): void {
    this.decide(({ choices: [choice] }) => ({
      kind: "resolve",
      responderId: ogre,
      choice: opportunityAttackProcedureSelectionForTest(choice),
    }));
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

  aimRay(caster: CombatantId): void {
    this.reply(
      spellTargetFill(this.hole("targetChoice"), "ray_of_frost", caster, mover),
    );
  }

  attack(): void {
    this.reply(
      attackRollFill(this.hole("attackRoll"), { naturalD20: 8, total: 13 }),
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
    expect(this.outcome()).toBe("settled");
  }

  walk(leavesOgre: boolean): void {
    this.start(
      findAct(this.session, {
        tag: "runtimeCommand",
        command: "move",
        actorId: mover,
      }).subject,
    );
    const hole = this.hole("movement");
    this.reply(
      movementFill(hole, {
        path: testMovementPath({
          distanceFeet: 5,
          difficultTerrain: "areaDifficultTerrain",
        }),
        provokedOpportunityAttacks: leavesOgre
          ? [
              {
                reactorId: ogre,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  statBlockAttackSubjectForTest(
                    this.current().state,
                    ogre,
                    "Greatclub",
                    "actions",
                  ),
                ),
              },
            ]
          : [],
        areaDifficultTerrain: movementHazardTerrainAsAsked(hole, {
          areaId: spikeGrowthAreaId,
          damageDistanceFeet: 5,
        }),
      }),
    );
  }

  view() {
    const { state } = this.current();
    const creature = requireCombatant(state, mover);
    const reaction = (id: CombatantId) =>
      requireCombatant(state, id).reactionAvailable;
    return {
      hp: Number(creature.hp),
      shield: !reaction(mover),
      first: {
        held: state.readiedSpells.has(firstRay),
        free: reaction(firstRay),
      },
      second: {
        held: state.readiedSpells.has(secondRay),
        free: reaction(secondRay),
      },
      windows: state.interruptStack.length,
    };
  }
}

/** The mover's turn: the spikes are grown, and both Rays are held. */
function seat(
  selected: Selected | undefined,
  secondWaitsFor: "afterDamage" | "attackHit" = "afterDamage",
) {
  const table = new Table(battle(), selected);
  const spikes = spellAct({
    session: table.current(),
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  table.start(
    spikes.subject,
    spikeGrowthAreaFill(findHole(spikes.initialHoles, "spellAreaChoice")),
  );
  table.endTurn(druid);
  for (const [caster, trigger] of [
    [firstRay, "afterDamage"],
    [secondRay, secondWaitsFor],
  ] as const) {
    table.start(
      findAct(table.current(), {
        tag: "actionSpell",
        actorId: caster,
        invocation: cantripSpellInvocationRef(
          "ray_of_frost",
          "spellAttackDamage",
        ),
        mode: { tag: "ready", trigger },
      }).subject,
    );
    table.endTurn(caster);
  }
  table.endTurn(ogre);
  return table;
}

const offered = (trigger: string, ...responders: readonly CombatantId[]) =>
  `${trigger}: ${responders.join()}`;
const SHIELD = offered("attackHit", mover);

type Step = {
  readonly step: string;
  readonly take: (table: Table) => void;
  /** The question that the step leads to, and the mover's HP then. */
  readonly asks: string;
  readonly hp: number;
  /** The answer to a window that the release itself opened. */
  readonly closesWindow?: true;
};

/** One Ray at a mover who does not use Shield, up to the roll of its damage. */
const ray = (caster: CombatantId, hp: number, window: string): Step[] => [
  {
    step: "release",
    take: (table) => table.react(caster, "releaseReadiedSpell"),
    asks: "targetChoice",
    hp,
  },
  {
    step: "target",
    take: (table) => table.aimRay(caster),
    asks: "attackRoll",
    hp,
  },
  { step: "attack roll", take: (table) => table.attack(), asks: window, hp },
];
const unshielded = (hp: number): Step => ({
  step: "no Shield",
  take: (table) => table.decline(mover),
  asks: "rolledDice",
  hp,
  closesWindow: true,
});
const hurt = (asks: string, hp: number): Step => ({
  step: "Ray damage",
  take: (table) => table.roll(3),
  asks,
  hp,
});
const named = (depth: string, steps: readonly Step[]) =>
  steps.map((step) => ({ ...step, step: `${depth}: ${step.step}` }));

type Scene = {
  readonly scene: string;
  readonly secondWaitsFor?: "attackHit";
  readonly root: (table: Table) => void;
  readonly asks: string;
  readonly hp: number;
  readonly steps: readonly Step[];
  /** What is left of the Move, and the HP that the mover keeps. */
  readonly ends?: (table: Table) => void;
  readonly finalHp: number;
};

const spikes = (table: Table) => {
  table.walk(false);
  table.roll(2, 2);
};
const declinedOgre = (table: Table) => {
  table.walk(true);
  table.decline(ogre);
  table.roll(2, 2);
};
const struck = (table: Table) => {
  table.walk(true);
  table.greatclub(7);
  expect(table.outcome()).toBe(SHIELD);
  table.decline(mover);
  table.roll(2, 2);
};
const spikesLeft = (table: Table) => table.roll(2, 2);

/** The second Ray answers the damage of the first, inside its release. */
const rayAfterRay = (hp: number, ends: string): Step[] => [
  ...named("first Ray", [
    ...ray(firstRay, hp, SHIELD),
    unshielded(hp),
    hurt(offered("afterDamage", secondRay), hp - 3),
  ]),
  ...named("second Ray", [
    ...ray(secondRay, hp - 3, SHIELD),
    unshielded(hp - 3),
    hurt(ends, hp - 6),
  ]),
];

const BOTH = offered("afterDamage", firstRay, secondRay);
const SCENES: readonly Scene[] = [
  {
    scene: "directly after the spikes",
    root: spikes,
    asks: BOTH,
    hp: 18,
    steps: rayAfterRay(18, "settled"),
    finalHp: 12,
  },
  {
    scene: "after a declined Opportunity Attack",
    root: declinedOgre,
    asks: BOTH,
    hp: 18,
    steps: rayAfterRay(18, "settled"),
    finalHp: 12,
  },
  {
    scene: "at the damage of an Opportunity Attack",
    root: struck,
    asks: BOTH,
    hp: 14,
    steps: rayAfterRay(14, "rolledDice"),
    ends: spikesLeft,
    finalHp: 4,
  },
  {
    scene: "against Shield",
    root: spikes,
    asks: BOTH,
    hp: 18,
    steps: named("first Ray", [
      ...ray(firstRay, 18, SHIELD),
      {
        step: "Shield",
        take: (table) => table.react(mover, "castTriggeredReactionSpell"),
        asks: offered("afterDamage", secondRay),
        hp: 18,
        closesWindow: true,
      },
    ]),
    ends: (table) => table.decline(secondRay),
    finalHp: 18,
  },
  {
    scene: "with the second Ray at the hit of the first",
    secondWaitsFor: "attackHit",
    root: spikes,
    asks: offered("afterDamage", firstRay),
    hp: 18,
    steps: [
      ...named(
        "first Ray",
        ray(firstRay, 18, offered("attackHit", secondRay, mover)),
      ),
      ...named("second Ray", [
        ...ray(secondRay, 18, SHIELD),
        unshielded(18),
        hurt(SHIELD, 15),
      ]),
      ...named("first Ray", [unshielded(15), hurt("settled", 12)]),
    ],
    finalHp: 12,
  },
];

const IMPLEMENTATIONS = {
  "that waits for its windows": waits,
  "that the runtime replays": replayed,
} as const;
const styles = Object.keys(IMPLEMENTATIONS) as (keyof typeof IMPLEMENTATIONS)[];

/** Where the game is saved and opened again: before each answer of these steps. */
const PLAYS = [
  { play: "live", restored: undefined },
  { play: "restored throughout the first Ray", restored: "first Ray" },
  { play: "restored throughout the second Ray", restored: "second Ray" },
] as const;
const playsOf = <S extends Scene>(scene: S) =>
  PLAYS.filter(
    ({ restored }) =>
      restored === undefined ||
      scene.steps.some(({ step }) => step.startsWith(restored)),
  ).map((play) => ({ ...scene, ...play }));
const PAUSES = [
  { pause: "live", reopens: false },
  { pause: "restored", reopens: true },
];

/** The style of an implementation that can play the scene to its end. */
const playable = SCENES.flatMap((scene) =>
  styles
    .filter(
      (style) =>
        scene.secondWaitsFor === undefined ||
        style === "that waits for its windows",
    )
    .map((style) => ({ ...scene, style })),
);

/** Every step that asks the implementation, with the implementation refusing it. */
const refusals = playable.flatMap((game) =>
  game.steps.flatMap((refused, index) =>
    // One that waits goes on by itself once its own window has closed.
    game.style === "that waits for its windows" && refused.closesWindow === true
      ? []
      : PAUSES.map((pause) => ({ ...game, ...pause, index, refused })),
  ),
);

function openScene(scene: Scene, selected: Selected | undefined) {
  const table = seat(selected, scene.secondWaitsFor);
  scene.root(table);
  expect({ asks: table.outcome(), hp: table.view().hp }).toEqual({
    asks: scene.asks,
    hp: scene.hp,
  });
  return table;
}

function take(table: Table, { step, take, asks, hp }: Step): void {
  take(table);
  expect({ step, asks: table.outcome(), hp: table.view().hp }).toEqual({
    step,
    asks,
    hp,
  });
}

function playThrough(
  table: Table,
  { steps, restored }: ReturnType<typeof playsOf>[number],
): void {
  for (const step of steps) {
    table.reopens = restored !== undefined && step.step.startsWith(restored);
    take(table, step);
  }
  table.reopens = false;
}

function finish(table: Table, { ends, finalHp }: Scene): void {
  ends?.(table);
  expect({
    outcome: table.outcome(),
    hp: table.view().hp,
    windows: table.view().windows,
  }).toEqual({ outcome: "settled", hp: finalHp, windows: 0 });
}

describe("a readied Ray given to a selected implementation", () => {
  test.for(playable.flatMap(playsOf))(
    "$scene, $play, by one $style: it makes every step",
    (game) => {
      const selected = switchable(IMPLEMENTATIONS[game.style]);
      const table = openScene(game, selected);
      playThrough(table, game);
      finish(table, game);
      expect(selected.told.calls).toBeGreaterThan(0);
      expect(replacements()).toBe(0);
    },
  );

  test.for(refusals)(
    "$scene, $pause, by one $style: refused at step $index, $refused.step",
    ({ index, refused, reopens, ...game }) => {
      const selected = switchable(IMPLEMENTATIONS[game.style]);
      const table = openScene(game, selected);
      for (const step of game.steps.slice(0, index)) take(table, step);
      const before = { ...table.view(), asks: table.asks() };
      const calls = selected.told.calls;
      table.reopens = reopens;
      selected.told.refuses = true;
      refused.take(table);
      expect(selected.told.calls).toBeGreaterThan(calls);
      expect({
        outcome: table.outcome(),
        ...table.view(),
        asks: table.asks(),
      }).toEqual({ outcome: `refused: ${REFUSED}`, ...before });
      selected.told.refuses = false;
      take(table, refused);
      table.reopens = false;
      for (const step of game.steps.slice(index + 1)) take(table, step);
      finish(table, game);
      expect(replacements()).toBe(0);
    },
  );

  test.for(playable)(
    "$scene, by one $style: no save opens without it",
    (game) => {
      const selected = switchable(IMPLEMENTATIONS[game.style]);
      const table = openScene(game, selected);
      for (const step of game.steps) {
        take(table, step);
        if (table.view().windows === 0) continue;
        const opened = table.restore(null);
        expect(Result.isFailure(opened) ? opened.failure : "opened").toMatch(
          /selected procedure dependency is unavailable|does not replay/,
        );
      }
    },
  );

  test.for(SCENES.flatMap(playsOf))(
    "$scene, $play: native play is the same",
    (game) => {
      const table = openScene(game, undefined);
      playThrough(table, game);
      finish(table, game);
    },
  );

  // The transaction remembers one selected release, so the inner Ray displaces
  // the outer one. An implementation that waits keeps its own place. For one that
  // is replayed the outer release has nobody left, and says so.
  test.for(
    PAUSES.flatMap((pause) => [
      {
        ...pause,
        answer: "no Shield",
        take: (table: Table) => table.decline(mover),
      },
      {
        ...pause,
        answer: "Shield",
        take: (table: Table) =>
          table.react(mover, "castTriggeredReactionSpell"),
      },
    ]),
  )(
    "$pause: a replayed Ray displaced by a Ray at its hit is refused at $answer, not made natively",
    ({ reopens, take: answer }) => {
      const scene = SCENES.find((s) => s.secondWaitsFor === "attackHit");
      if (scene === undefined) throw new Error("Expected the nested scene.");
      const selected = switchable(replayed);
      const table = openScene(scene, selected);
      for (const step of scene.steps.slice(0, 8)) take(table, step);
      const before = table.view();
      table.reopens = reopens;
      answer(table);
      expect({
        outcome: table.outcome(),
        asks: table.asks(),
        ...table.view(),
      }).toEqual({
        outcome: "refused: The selected procedure route is unavailable.",
        asks: SHIELD,
        ...before,
      });
      expect(replacements()).toBe(0);
    },
  );
});
