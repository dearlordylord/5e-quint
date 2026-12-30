// Expected numbers, by hand. The mover has 22 HP and AC 13. The spikes deal
// 2 + 2, the Ogre's Greatclub 2 + 2 + 4, each Ray 3. A Ray rolls 13: it hits AC
// 13 and misses AC 18, which Shield gives ("a +5 bonus to AC, including against
// the triggering attack", .references/srd-5.2.1/spells.md, Shield).
import { statBlockId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import {
  afterAll,
  beforeAll,
  beforeEach,
  expect,
  vi,
  type MockInstance,
} from "vitest";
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
export const firstRay = combatantId("release-first-ray");
export const secondRay = combatantId("release-second-ray");
export const thirdRay = combatantId("release-third-ray");
export const ogre = combatantId("release-ogre");
export const mover = combatantId("release-mover");
export const REFUSED = "The selected release refuses.";

type Implementation = BattleProcedureRoute["resolve"];
type ReleaseNatively = typeof nativeRelease.resolveReleaseReadiedSpellCommand;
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

let native: MockInstance<ReleaseNatively> | undefined;
/** What the native release was given by an implementation. */
let owned = new WeakSet<object>();

/** Watches the native release for the tests of the file that calls this. */
export function watchNativeReleases(): void {
  beforeAll(() => {
    native = vi.spyOn(nativeRelease, "resolveReleaseReadiedSpellCommand");
  });
  beforeEach(() => {
    native?.mockClear();
    owned = new WeakSet();
  });
  afterAll(() => {
    native?.mockRestore();
    native = undefined;
  });
}

/** Whose release the native procedure made without an implementation. */
export function nativeReleases(): readonly CombatantId[] {
  if (native === undefined)
    throw new Error("The native release is not watched.");
  return native.mock.calls
    .filter(([input]) => !owned.has(input))
    .map(([input]) => input.subject.readiedSpellCasterId);
}

/** Waits for each Reaction window by itself. */
export const waits: Implementation = (admitted) =>
  resolveCoreReadiedSpell(releaseOf(admitted), admitted.interruptRouteOptions);

/** Leaves the runtime to replay the release once a Reaction window has closed. */
export const replayed: Implementation = (admitted) => {
  const release = releaseOf(admitted);
  owned.add(release);
  const occurrence = admitted.interruptRouteOptions.handledInterruptOccurrence;
  return nativeRelease.resolveReleaseReadiedSpellCommand(
    release,
    occurrence === undefined
      ? {}
      : {
          replayingInterruptedProcedure: true,
          handledInterruptTrigger: occurrence.trigger,
        },
  );
};

/** An implementation that a host knows by name and can tell to refuse. */
export function selectedImplementation(
  implementationId: string,
  implementation: Implementation,
) {
  const told = { refuses: false };
  /** Whose release it was asked to make, once for each time. */
  const asked: CombatantId[] = [];
  const resolve: Implementation = (admitted) => {
    asked.push(releaseOf(admitted).subject.readiedSpellCasterId);
    return told.refuses
      ? invalidResult(admitted.input.state, "invalidFill", REFUSED)
      : implementation(admitted);
  };
  return { implementationId, told, asked, resolve };
}
export type Selected = ReturnType<typeof selectedImplementation>;
/** The implementation of each caster's release. The others play natively. */
export type Selection = ReadonlyMap<CombatantId, Selected>;

const releaseSelection = (selection: Selection, subject: BattleSubject) =>
  subject.tag === "runtimeCommand" && subject.command === "releaseReadiedSpell"
    ? selection.get(subject.readiedSpellCasterId)
    : undefined;

const dependenciesOf = (selected: Iterable<Selected>) =>
  new Map(
    [...selected].map(({ implementationId, resolve }) => [
      implementationId,
      resolve,
    ]),
  );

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

function battle(casters: readonly CombatantId[]): BattleRuntimeSession {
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
      ...casters.map((caster, index) => raySeed(caster, 15 - index)),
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
export class Table {
  /** Whether it saves the open question and opens it again before it answers. */
  reopens = false;
  /** The implementation that this host selects for every Reaction, if it does. */
  selectsForAll: Selected | undefined;
  /** What this host selects and cannot run. */
  readonly lacks = new Set<Selected>();
  private last: BattleRuntimeTransactionResult | null = null;
  private open: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction;
  } | null = null;

  constructor(
    private session: BattleRuntimeSession,
    private readonly selection: Selection,
  ) {}

  current(): BattleRuntimeSession {
    return this.open?.session ?? this.session;
  }

  private submit(operation: BattleRuntimeTransactionOperation): void {
    if (this.reopens) this.reopen();
    const { open, selection } = this;
    const result = settleBattleRuntimeTransaction({
      session: open?.session ?? this.session,
      transaction: open?.transaction ?? null,
      operation,
      ...(selection.size === 0
        ? {}
        : {
            interruptProcedureDeployment: {
              selectOfferedInterruptProcedure: (subject) =>
                (this.selectsForAll ?? releaseSelection(selection, subject))
                  ?.implementationId,
              dependencies: dependenciesOf(
                [...selection.values()].filter(
                  (selected) => !this.lacks.has(selected),
                ),
              ),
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
  restore(known: Iterable<Selected> = this.selection.values()) {
    if (this.open === null) throw new Error("Expected an open question.");
    const { session, transaction } = this.open;
    return restoreBattleRuntimeContinuation(
      structuredClone(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        ),
      ),
      undefined,
      dependenciesOf(known),
    );
  }

  reopen(): void {
    if (this.open === null) return;
    const { session } = this.open;
    // The save is opened by implementations that took these answers before.
    const refusing = [...this.selection.values()].filter(
      ({ told }) => told.refuses,
    );
    for (const { told } of refusing) told.refuses = false;
    const restored = Result.getOrThrow(this.restore());
    for (const { told } of refusing) told.refuses = true;
    if (restored.transaction === null)
      throw new Error("Expected the restored question.");
    expect(restored.session.state).toEqual(session.state);
    this.open = {
      session: restored.session,
      transaction: restored.transaction,
    };
  }

  frontier() {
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

  /** Keeps the open question, and returns the way back to it. */
  keep(): () => void {
    const { session, last, open } = this;
    return () => {
      this.session = session;
      this.last = last;
      this.open = open;
    };
  }

  /** Why the last answer was refused, if it was. */
  refusal(): string | null {
    const { last } = this;
    return last !== null &&
      (last.tag === "defect" || last.resolution.tag === "invalid")
      ? this.outcome()
      : null;
  }

  /** The question that is open, also after a refusal. */
  asks(): string {
    if (this.open === null) return "nothing";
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

  /** The Opportunity Attack that the walk provokes, up to its attack roll. */
  strike(): void {
    this.decide(({ choices: [choice] }) => ({
      kind: "resolve",
      responderId: ogre,
      choice: opportunityAttackProcedureSelectionForTest(choice),
    }));
  }

  greatclub(naturalD20: number): void {
    this.strike();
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
    const rays = [firstRay, secondRay, thirdRay].flatMap((caster) => {
      const wizard = state.combatants.get(caster);
      return wizard === undefined
        ? []
        : [
            {
              caster,
              held: state.readiedSpells.has(caster),
              free: wizard.reactionAvailable,
            },
          ];
    });
    return {
      hp: Number(creature.hp),
      shield: !creature.reactionAvailable,
      rays,
      windows: state.interruptStack.length,
    };
  }
}

type Waits = "afterDamage" | "attackHit";

/** The mover's turn: the spikes are grown, and each Ray is held. */
export function seat(
  selection: Selection,
  held: readonly (readonly [caster: CombatantId, waitsFor: Waits])[],
) {
  const table = new Table(battle(held.map(([caster]) => caster)), selection);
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
  for (const [caster, trigger] of held) {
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

export type Answer = {
  readonly name: string;
  readonly take: (table: Table) => void;
};

/** Every answer that a host can give to the open question: one die, no variants. */
export function answersTo(table: Table): readonly Answer[] {
  const frontier = table.frontier();
  if (frontier.kind === "interruptDecision")
    return frontier.decisionHole.eligibleResponders.flatMap((responder) => [
      responder === mover
        ? {
            name: "Shield",
            take: (open: Table) =>
              open.react(mover, "castTriggeredReactionSpell"),
          }
        : {
            name: `release ${responder}`,
            take: (open: Table) => open.react(responder, "releaseReadiedSpell"),
          },
      {
        name: `decline ${responder}`,
        take: (open: Table) => open.decline(responder),
      },
    ]);
  const { replaySubject } = frontier;
  if (
    replaySubject.tag !== "runtimeCommand" ||
    replaySubject.command !== "releaseReadiedSpell"
  )
    throw new Error(`Expected a question of a Ray, got ${table.asks()}.`);
  const caster = replaySubject.readiedSpellCasterId;
  switch (frontier.holes[0].kind) {
    case "targetChoice":
      return [{ name: "target", take: (open) => open.aimRay(caster) }];
    case "attackRoll":
      return [{ name: "attack roll", take: (open) => open.attack() }];
    case "rolledDice":
      return [{ name: "damage", take: (open) => open.roll(3) }];
    default:
      throw new Error(`Unexpected question ${table.asks()}.`);
  }
}
