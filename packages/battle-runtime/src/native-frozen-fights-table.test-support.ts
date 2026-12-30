// A table that plays the present Battle Runtime through its host transaction
// and answers what only a table knows: who stands where and who sees whom. It
// knows nothing of the frozen fights.
import { deserialize, serialize } from "node:v8";
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import type {
  CreatureId,
  SpellId,
} from "../../../docs/design/battle-execution/experiments/rule-contract/expectations/types.ts";
import {
  attackTargetFill,
  characterAttackSubjectForTest,
  characterSpellInvocationRefForProcedureRefForTest,
  combatantId,
  statBlockAttackSubjectForTest,
} from "./battle-runtime.test-support.ts";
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
import { linkedDefenseResistanceDamageShareSeparationFactsHole } from "./battle-reducer/linked-defense-damage-share.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
  snapshotBattle,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
} from "./index.ts";
import {
  flamingSphereAreaFill,
  linkedDefenseResistanceDamageShareSpellTargetFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

export type HoleOf<Kind extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;
type Facts = NonNullable<
  Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
>;

/** Something a player or the GM starts while no question is open. */
export type Act =
  | {
      readonly act: "attack";
      readonly by: CreatureId;
      readonly weapon: string;
      readonly at: CreatureId;
      /** The target stands in the dark and can't see the attacker. */
      readonly unseen?: true;
    }
  | { readonly act: "nick"; readonly by: CreatureId; readonly at: CreatureId }
  | {
      readonly act: "cast";
      readonly by: CreatureId;
      readonly spell: string;
      readonly on: readonly CreatureId[];
    }
  | { readonly act: "endTurn"; readonly by: CreatureId }
  | { readonly act: "endTurnBesideSphere"; readonly by: CreatureId }
  | { readonly act: "multiattack"; readonly by: CreatureId }
  | { readonly act: "dodge"; readonly by: CreatureId }
  | { readonly act: "disengage"; readonly by: CreatureId }
  | { readonly act: "fall"; readonly who: CreatureId }
  | { readonly act: "land"; readonly who: CreatureId }
  | { readonly act: "flames" }
  | { readonly act: "tooFarApart" };

/** Whose casting whom may answer, by where they stand and what they see. */
export type CastingsAnswered = Partial<
  Record<CreatureId, readonly CreatureId[]>
>;

const id = (creature: CreatureId) => combatantId(creature);

/** A character's features ask the table whether the reactor sees the source. */
export const damageSourceFacts = (hole: BattleHole): Facts =>
  "damageTakenReactionRequests" in hole &&
  hole.damageTakenReactionRequests !== undefined
    ? hole.damageTakenReactionRequests.map(
        ({ requiresVisibleSource: _asked, ...fact }) => ({
          ...fact,
          reactorCanSeeSource: true,
        }),
      )
    : [];

export function openTable(
  initial: BattleRuntimeSession,
  castingsAnswered: CastingsAnswered = {},
) {
  let session = initial;
  let transaction: BattlePendingTransaction | null = null;
  /** What the acts so far say of the open question's surroundings. */
  let current: Act | null = null;

  const frontier = () => {
    if (transaction === null) return null;
    const view = battlePendingTransactionEnvelopeForSession(
      transaction,
      session,
    );
    if (view.tag !== "valid")
      throw new Error(`Expected the current frontier, got ${view.tag}.`);
    const next = view.envelope.frontier;
    if (next.kind === "acts") throw new Error("Expected an open question.");
    return next;
  };

  /** Takes the result, or says why the battle refuses and changes nothing. */
  function take(result: BattleRuntimeTransactionResult): string | null {
    if (result.tag === "defect")
      return `defect: ${JSON.stringify(result.issue)}`;
    if (result.tag === "invalid") return result.resolution.message;
    session =
      result.tag === "settled" ? result.session : result.resolution.session;
    transaction = result.tag === "settled" ? null : result.transaction;
    return null;
  }
  const settle = (operation: BattleRuntimeTransactionOperation) =>
    settleBattleRuntimeTransaction({ session, transaction, operation });

  /** Why the battle would refuse it. The battle stays as it is. */
  const refusal = (operation: BattleRuntimeTransactionOperation) => {
    const result = settle(operation);
    return result.tag === "invalid"
      ? result.resolution.message
      : result.tag === "defect"
        ? `defect: ${JSON.stringify(result.issue)}`
        : null;
  };
  function submit(operation: BattleRuntimeTransactionOperation) {
    const issue = take(settle(operation));
    if (issue !== null)
      throw new Error(`Refused: ${issue} ${JSON.stringify(operation)}`);
  }

  /** Who could answer this casting and has said nothing yet, by the table's map. */
  const castingFacts = (hole: BattleHole): Facts =>
    "spellCastReactionRequests" in hole &&
    hole.spellCastReactionRequests !== undefined
      ? hole.spellCastReactionRequests.flatMap(
          ({ requiresVisibleCaster: _asked, ...fact }) =>
            Object.entries(castingsAnswered).some(
              ([caster, reactors]) =>
                combatantId(caster) === fact.casterId &&
                (reactors ?? []).some(
                  (reactor) => id(reactor) === fact.reactorId,
                ),
            )
              ? [{ ...fact, reactorCanSeeCaster: true }]
              : [],
        )
      : [];
  /** The facts an act or a Reaction takes with it before anything is rolled. */
  const factFills = (holes: readonly BattleHole[]): readonly BattleFill[] =>
    holes.flatMap((hole): readonly BattleFill[] =>
      hole.kind === "targetSpatialFacts" && "spellCastReactionRequests" in hole
        ? [
            {
              kind: "targetSpatialFacts",
              holeId: hole.holeId,
              spatialFacts: castingFacts(hole),
            },
          ]
        : [],
    );

  function actMatching(act: Act): AvailableBattleAct | undefined {
    const wanted = (matches: (offered: AvailableBattleAct) => boolean) =>
      discoverBattleActs(session).find(matches);
    switch (act.act) {
      case "attack": {
        const { origin } = creature(act.by);
        const subject =
          origin.kind === "character"
            ? characterAttackSubjectForTest(
                session.state,
                id(act.by),
                act.weapon,
              )
            : statBlockAttackSubjectForTest(
                session.state,
                id(act.by),
                act.weapon,
                "actions",
              );
        return wanted((offered) => sameBattleSubject(offered.subject, subject));
      }
      case "nick":
        return wanted(
          ({ subject }) => subject.tag === "attackActionOffHandAttack",
        );
      case "cast":
        return wanted(
          (offered) =>
            battleActSpellPresentation(offered)?.invocation.spellId ===
              act.spell &&
            (offered.subject.tag !== "actionSpell" ||
              offered.subject.mode.tag === "cast"),
        );
      case "endTurn":
        return wanted(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "endTurn" &&
            subject.actorId === id(act.by),
        );
      case "endTurnBesideSphere":
        return wanted(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "movableZoneSave" &&
            subject.trigger === "endsTurnWithinFiveFeetOfSphere" &&
            subject.actorId === id(act.by),
        );
      case "multiattack":
        return wanted(
          ({ subject }) =>
            subject.tag === "action" && subject.action === "multiattack",
        );
      case "dodge":
        return wanted(
          ({ subject }) =>
            subject.tag === "action" && subject.action === "dodge",
        );
      case "disengage":
        return wanted(
          ({ subject }) =>
            subject.tag === "bonusActionStandardAction" &&
            subject.action === "disengage",
        );
      case "land":
        return wanted(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "resolveFallDamageLanding" &&
            subject.targetId === id(act.who),
        );
      case "flames": {
        const [due, ...others] = discoverBattleActs(session);
        return others.length === 0 ? due : undefined;
      }
      case "tooFarApart":
        return wanted(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "linkedDefenseResistanceDamageShareSeparation",
        );
      case "fall":
        return undefined;
    }
  }

  function begin(act: Act, fallingCreatures: readonly CreatureId[] = []) {
    if (transaction !== null)
      throw new Error("A question is still open, so nothing else can begin.");
    current = act;
    if (act.act === "fall") return fall(act.who, fallingCreatures);
    const offered = actMatching(act);
    if (offered === undefined)
      throw new Error(
        `The battle doesn't offer ${JSON.stringify(act)}, but ${discoverBattleActs(
          session,
        )
          .map(({ label }) => label)
          .join(" | ")}`,
      );
    submit({
      kind: "ordinarySubject",
      subject: offered.subject,
      fills: [
        ...factFills(offered.initialHoles),
        ...(act.act === "tooFarApart"
          ? offered.initialHoles.flatMap(tooFarFill)
          : []),
      ],
    });
  }
  /** More than 60 feet lie between the two rings. */
  const tooFarFill = (hole: BattleHole): readonly BattleFill[] => {
    if (
      hole.kind !== "targetSpatialFacts" ||
      !("linkedEffectSeparation" in hole)
    )
      return [];
    const { maxDistanceFeet: _limit, ...fact } = (
      hole as ReturnType<
        typeof linkedDefenseResistanceDamageShareSeparationFactsHole
      >
    ).linkedEffectSeparation;
    return [
      {
        kind: "targetSpatialFacts",
        holeId: hole.holeId,
        spatialFacts: [{ ...fact, distanceFeet: movementFeet(65) }],
      },
    ];
  };
  /** The table reports one fall, and every creature that somebody could catch. */
  function fall(who: CreatureId, falling: readonly CreatureId[]) {
    const facts = [...session.context.characters].flatMap(
      ([reactorId, { spellPresentationSources }]) =>
        spellPresentationSources.flatMap(({ procedureRef }) => {
          const invocation = invocationOf(reactorId, procedureRef);
          return invocation?.spellId === "feather_fall" &&
            invocation.tag === "spellSlot"
            ? falling.map((creature) => ({
                kind: "fallingCreatureMitigationTrigger" as const,
                reactorId,
                sourceProcedureRef: procedureRef,
                witness: {
                  kind: "visibleCreatureFalls" as const,
                  fallingCreatureId: id(creature),
                  distanceFeet: movementFeet(30),
                },
              }))
            : [];
        }),
    );
    const issue = take(
      settleCreatureFallsRuntimeTransaction({
        session,
        transaction,
        fallingCreatureId: id(who),
        reactionSpellTargetFacts: facts,
      }),
    );
    if (issue !== null) throw new Error(`Refused: ${issue}`);
  }

  function invocationOf(
    actorId: CombatantId,
    procedureRef: Parameters<
      typeof characterSpellInvocationRefForProcedureRefForTest
    >[2],
  ) {
    try {
      return characterSpellInvocationRefForProcedureRefForTest(
        session,
        actorId,
        procedureRef,
      );
    } catch {
      return undefined;
    }
  }

  /** The answer to a question about places, sight or the act's own target. */
  function tableFact(hole: BattleHole): BattleFill | null {
    if (current === null) return null;
    if (hole.kind === "targetChoice" && hole.attack !== undefined) {
      if (current.act !== "attack" && current.act !== "nick") return null;
      const { by, at } = current;
      return attackTargetFill(hole, id(by), id(at), undefined, [
        ...damageSourceFacts(hole),
        ...("unseen" in current && current.unseen === true
          ? [
              {
                kind: "attackTargetCannotSeeAttacker" as const,
                attackerId: id(by),
                targetId: id(at),
              },
            ]
          : []),
      ]);
    }
    if (current.act !== "cast") return null;
    const { by, on, spell } = current;
    const [first] = on;
    if (
      hole.kind === "targetChoice" &&
      hole.pushRequest === undefined &&
      first !== undefined
    )
      return spell === "warding_bond"
        ? linkedDefenseResistanceDamageShareSpellTargetFill(
            hole,
            spell,
            id(by),
            id(first),
          )
        : spellTargetFill(hole, spell, id(by), id(first));
    if (hole.kind === "spellTargetList")
      return spellTargetListFill(hole, id(by), spell, on.map(id));
    if (hole.kind === "spellAreaChoice" && spell === "flaming_sphere")
      return flamingSphereAreaFill(hole);
    if (hole.kind === "damageTypeChoice")
      return { kind: "damageTypeChoice", holeId: hole.holeId, value: "fire" };
    return null;
  }

  function creature(who: CreatureId) {
    const found = session.state.combatants.get(id(who));
    if (found === undefined) throw new Error(`Expected ${who}.`);
    return found;
  }

  /** The spell a creature concentrates on, by the name of its record. */
  function concentrationOf(who: CreatureId): string {
    const { concentration } = creature(who);
    if (concentration === null) return "none";
    const invocation = invocationOf(id(who), concentration.sourceProcedureRef);
    return invocation?.spellId ?? "unknown";
  }

  /** Everything about a creature that a player keeps on paper. */
  function sheetOf(who: CreatureId) {
    const found = creature(who);
    const shown = snapshotBattle(session.state).combatants.find(
      ({ combatantId: shownId }) => shownId === id(who),
    );
    if (shown === undefined) throw new Error(`Expected ${who}.`);
    const context = session.context.characters.get(id(who));
    const character = found.origin.kind === "character" ? found.origin : null;
    const { zeroHpLifecycle: life } = found;
    const usesDeathSaves = life.policy === "usesDeathSavingThrows";
    return {
      hp: Number(found.hp),
      tempHp: Number(found.tempHp),
      ac: Number(shown.armorClass),
      reaction: found.reactionAvailable,
      conditions: [...shown.conditions].sort(),
      concentration: concentrationOf(who),
      deathFailures:
        usesDeathSaves && life.deathSaves.tag === "dying"
          ? Number(life.deathSaves.deathSaves.failures)
          : 0,
      dead:
        Number(found.hp) === 0 &&
        (!usesDeathSaves || life.deathSaves.tag === "dead"),
      slots: Object.fromEntries(
        (character?.spellcasting?.spellSlots ?? []).map(
          ({ spellLevel, count, expended }) => [
            `level ${spellLevel}`,
            Number(count) - Number(expended),
          ],
        ),
      ),
      uses: Object.fromEntries(
        (character?.resources ?? []).flatMap((resource) => {
          const owner = context?.resourceOwnership.find(
            ({ resourcePoolRef }) =>
              resourcePoolRef === resource.resourcePoolRef,
          );
          return owner === undefined || !("usesRemaining" in resource)
            ? []
            : [
                [
                  owner.purpose.tag === "spellAccessFreeCast"
                    ? owner.purpose.spellId
                    : owner.unit.id,
                  Number(resource.usesRemaining),
                ],
              ];
        }),
      ),
      effects: found.activeEffects.map(({ kind }) => kind).sort(),
    };
  }

  /** Whether any creature still has an effect of the spell. */
  function spellLasts(spell: SpellId): boolean {
    const record = SPELL_RECORD[spell];
    return [...session.state.combatants.values()].some(({ activeEffects }) =>
      activeEffects.some(
        (effect) =>
          "sourceProcedureRef" in effect &&
          "sourceCombatantId" in effect &&
          effect.sourceProcedureRef !== undefined &&
          effect.sourceCombatantId !== undefined &&
          invocationOf(effect.sourceCombatantId, effect.sourceProcedureRef)
            ?.spellId === record,
      ),
    );
  }

  return {
    spellLasts,
    session: () => session,
    transaction: () => transaction,
    settled: () => transaction === null,
    actor: () => snapshotBattle(session.state).currentActorId,
    acts: () => discoverBattleActs(session),
    bonusActionLeft: () =>
      session.state.currentTurnResources.currentHasBonusAction,
    frontier,
    creature,
    sheetOf,
    invocationOf,
    factFills,
    begin,
    submit,
    refusal,
    /** Changes what a scene's start states and no act of this battle caused. */
    seed(change: (session: BattleRuntimeSession) => BattleRuntimeSession) {
      if (transaction !== null) throw new Error("A question is open.");
      session = change(session);
    },
    /** Answers every open question that only the table can answer. */
    tellFacts(): readonly string[] {
      const told: string[] = [];
      for (;;) {
        const next = frontier();
        if (next === null || next.kind !== "holes") return told;
        const fills = next.holes.flatMap((hole) => {
          const fill = tableFact(hole);
          return fill === null ? [] : [{ hole, fill }];
        });
        if (fills.length === 0) return told;
        told.push(...fills.map(({ hole }) => hole.label));
        submit({
          kind: "ordinarySubject",
          subject: next.replaySubject,
          fills: fills.map(({ fill }) => fill),
        });
      }
    },
    /** Saves to bytes, forgets the battle, and loads it again. */
    restart(): Buffer {
      const saved = serialize(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        ),
      );
      ({ session, transaction } = Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          deserialize(saved) as Parameters<
            typeof restoreBattleRuntimeContinuation
          >[0],
        ),
      ));
      return saved;
    },
  };
}

/** The record that each spell of the scenes has in the unit library. */
export const SPELL_RECORD = {
  wardingBond: "warding_bond",
  holdPerson: "hold_person",
  shield: "shield",
  flamingSphere: "flaming_sphere",
  bane: "bane",
  bless: "bless",
  fireShield: "fire_shield",
  sanctuary: "sanctuary",
  none: "none",
} as const satisfies Record<SpellId, string>;

export type FightTable = ReturnType<typeof openTable>;
