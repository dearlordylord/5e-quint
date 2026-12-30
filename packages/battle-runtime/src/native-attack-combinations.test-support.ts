// Plays level 1-3 attack combinations through the ordinary battle session and
// keeps every question the battle asks, in order. It answers nothing by itself.
import {
  defaultArmorClassState,
  loadoutHandUses,
} from "@dnd/shared-algebras/armor-class-algebra";
import { unitId as parseUnitId } from "@dnd/shared/game-facts";
import { attackBonus, DieRollResult, movementFeet } from "@dnd/shared/types";
import type { WeaponProficiency } from "@dnd/surface/surface/types";
import {
  admittedWeaponMasteryUnitRef,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleId,
  characterAttackSubjectForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  findHole,
  interruptDecisionFill,
  movementFill,
  pushedTargetFill,
  readyDeclarationFillForTest,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  spellRecord,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  testCharacterD20Statistics,
  testLibraryWeaponAttack,
  testMovementPath,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
} from "./battle-runtime-transaction.ts";
import {
  interruptChoiceResponderId,
  type BattleD20RollModifierTerm,
  type BattleDamageTakenReactionRequest,
  type BattleInterruptProcedureSelection,
} from "./battle-state-execution.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import {
  battleObjectId,
  battleTablePositionId,
  combatantId,
} from "./identity.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
  snapshotBattle,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";

import {
  spellTargetListFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { wardSaveFill } from "./sanctuary-reaction-attacks.test-support.ts";

export const striker = combatantId("striker");
export const target = combatantId("target");
export const second = combatantId("second");
export const ally = combatantId("ally");

type Seed = Parameters<typeof characterSeed>[0];
export type Hero = {
  readonly initiative: number;
  readonly classes?: Seed["classLevels"];
  readonly weapon?: string;
  readonly offHand?: string;
  readonly masteries?: readonly {
    readonly weapon: string;
    readonly mastery: string;
  }[];
  readonly units?: readonly string[];
  readonly spells?: readonly string[];
  readonly cantrips?: readonly string[];
  readonly slots?: Parameters<typeof wizardSpellcasting>[0] extends
    | infer Input
    | undefined
    ? NonNullable<Input> extends { readonly spellSlots?: infer Slots }
      ? Slots
      : never
    : never;
  readonly spellClass?: NonNullable<
    Parameters<typeof wizardSpellcasting>[0]
  >["className"];
  readonly resources?: Seed["resources"];
  readonly heroicInspiration?: Seed["heroicInspiration"];
  readonly hp?: number;
  readonly ac?: number;
};

const WEAPON_PROFICIENCIES = [
  { kind: "weapon_category", category: "simple" },
  { kind: "weapon_category", category: "martial" },
] satisfies readonly WeaponProficiency[];

/** 22 Hit Points, AC 15, +5 to hit and +3 damage with Strength, spell save DC 13. */
function hero(id: CombatantId, input: Hero) {
  const proficient = (weaponUnitId: string) => ({
    ...testLibraryWeaponAttack(weaponUnitId),
    attackBonus: attackBonus(5),
  });
  const weapon = input.weapon === undefined ? null : proficient(input.weapon);
  const offHand =
    input.offHand === undefined
      ? undefined
      : {
          ...proficient(input.offHand),
          weaponObjectId: battleObjectId(`off:${input.offHand}`),
        };
  const className = input.spellClass ?? "wizard";
  const seed = characterSeed({
    combatantId: id,
    displayName: String(id),
    initiative: input.initiative,
    currentHp: input.hp ?? 22,
    maxHp: 22,
    classLevels: input.classes ?? [
      {
        className:
          input.spells === undefined && input.cantrips === undefined
            ? "fighter"
            : className,
        level: 1,
      },
    ],
    d20Statistics: testCharacterD20Statistics({
      str: 16,
      dex: 10,
      int: 16,
      wis: 16,
      cha: 16,
    }),
    armorClass: {
      ...defaultArmorClassState(),
      base: {
        kind: "armor",
        category: "medium",
        formula: { kind: "medium_dex_max_2", base: input.ac ?? 15 },
      },
      armorTraining: new Set(["medium"]),
      ...loadoutHandUses({
        holdsShield: false,
        holdsOffHandWeapon: offHand !== undefined,
        mainWeaponGrip:
          weapon === null
            ? undefined
            : weapon.weapon.properties.some(({ kind }) => kind === "two_handed")
              ? "two_handed"
              : "one_handed",
      }),
    },
    attack: weapon,
    ...(weapon === null || offHand === undefined
      ? {}
      : {
          offHandAttack: offHand,
          selectedLoadout: {
            weapon: {
              itemId: weapon.weaponObjectId,
              unitId: weapon.weapon.weaponUnitId,
              grip: "one_handed" as const,
            },
            offHandWeapon: {
              itemId: offHand.weaponObjectId,
              unitId: offHand.weapon.weaponUnitId,
            },
          },
        }),
    weaponMasteries: (input.masteries ?? []).map((mastery) => ({
      weaponUnitId: parseUnitId(mastery.weapon),
    })),
    characterUnitRefs: [
      ...(input.masteries ?? []).map(({ mastery }) =>
        admittedWeaponMasteryUnitRef(mastery),
      ),
      ...(input.units ?? []).map((unit) =>
        supportedBattleUnitRef(unitLibrary.requireUnit(unit)),
      ),
    ],
    ...(input.resources === undefined ? {} : { resources: input.resources }),
    ...(input.heroicInspiration === undefined
      ? {}
      : { heroicInspiration: input.heroicInspiration }),
    ...(input.spells === undefined && input.cantrips === undefined
      ? {}
      : {
          spellcasting: wizardSpellcasting({
            className,
            cantrips: (input.cantrips ?? []).map(spellRecord),
            preparedSpells: (input.spells ?? []).map(spellRecord),
            ...(input.slots === undefined ? {} : { spellSlots: input.slots }),
          }),
        }),
  });
  return {
    ...seed,
    creatureInit: {
      ...seed.creatureInit,
      weaponProficiencies: WEAPON_PROFICIENCIES,
    },
  };
}

export function battleOf(
  name: string,
  heroes: Readonly<Record<string, Hero>>,
): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId(`native-attack-combinations-${name}`),
    combatants: Object.entries(heroes).map(([id, input]) =>
      hero(combatantId(id), input),
    ),
  });
}

type Hole<Kind extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;

/** `+1d4` for a Bless, `-1d4` for a Bane. */
function describeTerms(
  terms: readonly Pick<BattleD20RollModifierTerm, "delta">[] = [],
): string {
  return terms
    .map(({ delta }) =>
      "dice" in delta
        ? ` ${delta.sign}${delta.dice}d${delta.dieSize}`
        : ` ${JSON.stringify(delta)}`,
    )
    .join("");
}

/** The question in table words, with the facts these scenes turn on. */
function describeHole(hole: BattleHole): string {
  const { kind, label } = hole;
  switch (hole.kind) {
    case "targetChoice":
      return "pushRequest" in hole && hole.pushRequest !== undefined
        ? "where the push ends"
        : "target";
    case "attackRoll": {
      const asksAgain =
        "heroicInspirationRerolls" in hole &&
        hole.heroicInspirationRerolls !== undefined;
      return `attack roll ${hole.rollMode ?? "normal"}${describeTerms(
        hole.d20RollModifiers,
      )}${asksAgain ? " or Heroic Inspiration" : ""}`;
    }
    case "rolledDice":
      // A spell's damage question names its dice only in its label.
      return "damageDice" in hole && hole.damageDice !== undefined
        ? `damage ${hole.damageDice.groups
            .map(({ dice, dieSize }) => `${dice}d${dieSize}`)
            .join("+")}`
        : hole.label;
    case "concentrationSavingThrow":
      return `Concentration DC ${hole.dc}`;
    case "targetingSaveInterdictionOutcome":
      return "Sanctuary save";
    case "triggeredUseDecision":
    case "unitFeatureDecision":
      return hole.label;
    case "simultaneousEffectOrder":
      return `order ${hole.effects.map(({ label }) => label).join(", ")}`;
    case "savingThrowOutcome":
      return `save ${"ability" in hole ? hole.ability : hole.label}`;
    default:
      return `${kind}: ${label}`;
  }
}

export function playTable(initial: BattleRuntimeSession) {
  let session = initial;
  let transaction: BattlePendingTransaction | null = null;
  const asked: string[] = [];

  function frontier() {
    if (transaction === null) return null;
    const current = battlePendingTransactionEnvelopeForSession(
      transaction,
      session,
    );
    if (current.tag !== "valid")
      throw new Error(`Expected the current frontier, got ${current.tag}.`);
    return current.envelope.frontier;
  }

  /** Who is asked what, in the battle's own words. */
  function questions(): readonly string[] {
    const next = frontier();
    if (next === null) return [];
    if (next.kind === "interruptDecision")
      // A readied attack is offered once for each weapon change it allows.
      return [
        ...new Set(
          next.choices.map(
            (choice) =>
              `${interruptChoiceResponderId(choice)} answers ${next.trigger}: ${
                choice.kind === "nestedProcedure"
                  ? choice.subject.command
                  : choice.modifier.kind
              }`,
          ),
        ),
      ];
    if (next.kind !== "holes") return [];
    return next.holes.map((hole) => describeHole(hole));
  }

  function submit(operation: BattleRuntimeTransactionOperation) {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag === "invalid")
      throw new Error(`Refused: ${result.resolution.message}`);
    if (result.tag === "defect")
      throw new Error(`Defect: ${JSON.stringify(result.issue)}`);
    session = result.resolution.session;
    transaction = result.tag === "settled" ? null : result.transaction;
    asked.push(...questions());
  }

  function holes(): readonly BattleHole[] {
    const next = frontier();
    if (next?.kind !== "holes")
      throw new Error(
        `Expected questions, got ${next?.kind}: ${questions().join(" | ")}`,
      );
    return next.holes;
  }

  function hole<const Kind extends BattleHole["kind"]>(kind: Kind): Hole<Kind> {
    if (!holes().some((candidate) => candidate.kind === kind))
      throw new Error(`Expected ${kind}, got ${questions().join(" | ")}`);
    return findHole(holes(), kind);
  }

  function answer(...fills: readonly BattleFill[]) {
    const next = frontier();
    if (next?.kind !== "holes") throw new Error("Expected questions.");
    submit({
      kind: "ordinarySubject",
      subject: next.replaySubject,
      fills,
    });
  }

  /** Why the battle refuses an answer, which leaves it where it was. */
  function refusal(...fills: readonly BattleFill[]) {
    const next = frontier();
    if (next?.kind !== "holes") throw new Error("Expected questions.");
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation: {
        kind: "ordinarySubject",
        subject: next.replaySubject,
        fills,
      },
    });
    return result.tag === "invalid" ? result.resolution.message : null;
  }

  const acts = () => discoverBattleActs(session);
  function start(
    description: string,
    matches: (act: AvailableBattleAct) => boolean,
  ) {
    if (transaction !== null)
      throw new Error(`Still open: ${questions().join(" | ")}`);
    const act = acts().find(matches);
    if (act === undefined)
      throw new Error(
        `No act ${description} among: ${acts()
          .map(({ label }) => label)
          .join(" | ")}`,
      );
    submit({ kind: "ordinarySubject", subject: act.subject, fills: [] });
  }

  function decision(responder: CombatantId) {
    const next = frontier();
    if (next?.kind !== "interruptDecision")
      throw new Error(
        `Expected ${responder}'s Reaction, got ${questions().join(" | ")}`,
      );
    const choices = next.choices.filter(
      (choice) => interruptChoiceResponderId(choice) === responder,
    );
    if (choices.length === 0)
      throw new Error(`No Reaction for ${responder} in ${questions().join()}`);
    return { next, choices };
  }

  return {
    asked,
    questions,
    hole,
    holes,
    answer,
    refusal,
    acts,
    start,
    session: () => session,
    settled: () => transaction === null,
    creature(id: CombatantId) {
      const creature = session.state.combatants.get(id);
      if (creature === undefined) throw new Error(`Expected ${id}.`);
      return creature;
    },
    /** What a player reads off a sheet, for `toMatchObject`. */
    creatureFacts(id: CombatantId) {
      const creature = session.state.combatants.get(id);
      const shown = snapshotBattle(session.state).combatants.find(
        ({ combatantId: shownId }) => shownId === id,
      );
      if (creature === undefined || shown === undefined)
        throw new Error(`Expected ${id}.`);
      return {
        hp: Number(creature.hp),
        ac: Number(shown.armorClass),
        reaction: shown.reactionAvailable,
        conditions: [...shown.conditions],
        concentrates: creature.concentration !== null,
        ...(creature.origin.kind === "character"
          ? {
              heroicInspiration: creature.origin.heroicInspiration,
              slotsSpent: (
                creature.origin.spellcasting?.spellSlots ?? []
              ).reduce((sum, { expended }) => sum + Number(expended), 0),
            }
          : {}),
      };
    },
    /** The dice that the offered Reaction spell's save question lists. */
    reactionSaveTerms(responder: CombatantId): readonly string[] {
      const save = findHole(
        this.castReaction(responder).initialHoles,
        "savingThrowOutcome",
      );
      const bonuses =
        "targetBonuses" in save && save.targetBonuses !== undefined
          ? save.targetBonuses
          : [];
      return bonuses.flatMap((bonus) =>
        bonus.kind === "rollModifier" ? [describeTerms([bonus]).trim()] : [],
      );
    },
    releaseSpell(caster: CombatantId) {
      const choice = decision(caster).choices[0]!;
      if (
        choice.kind !== "nestedProcedure" ||
        choice.subject.command !== "releaseReadiedSpell"
      )
        throw new Error(`Expected a readied spell, got ${questions().join()}`);
      this.decide(caster, {
        kind: "releaseReadiedSpell",
        procedureRef: choice.subject.procedureRef,
        fills: [],
      });
    },
    /** Readies an attack with the main weapon. */
    readyAttack(trigger: string) {
      start(
        "Ready",
        ({ subject }) => subject.tag === "action" && subject.action === "ready",
      );
      const question = hole("readyDeclaration");
      const response = question.responseChoices.find(
        ({ kind }) => kind === "attack",
      );
      if (response === undefined) throw new Error("Expected a readied attack.");
      answer(readyDeclarationFillForTest(question, trigger, response));
    },
    reportReadyTrigger() {
      start(
        "report the readied trigger",
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "reportReadyTrigger",
      );
    },
    releaseAttack(reactor: CombatantId, at: CombatantId) {
      const attack = attackExecutionSelectionForSubjectForTest(
        characterAttackSubjectForTest(session.state, reactor, "Greatsword"),
      );
      this.decide(reactor, {
        kind: "releaseReadiedAttack",
        targetId: at,
        procedureRef: attack.procedureRef,
        fills: [
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_TARGET_HOLE_ID,
            spatialFacts: [
              attackTargetDistanceSpatialFact(
                reactor,
                at,
                attack,
                movementFeet(5),
              ),
            ],
          },
        ],
      });
    },
    /** The damage dice with Savage Attacker's two rolls and the die floor. */
    damageWithFeats(
      groups: readonly (readonly number[])[],
      feats: {
        readonly candidates?: readonly [
          readonly [number, number],
          readonly [number, number],
        ];
        readonly uses?: "first" | "second";
        readonly floor?: boolean;
      },
    ) {
      const question = hole("rolledDice");
      const savage =
        "weaponDamageDiceRollChoiceProcedureRefs" in question
          ? question.weaponDamageDiceRollChoiceProcedureRefs?.[0]
          : undefined;
      const floor =
        "attackDamageDieFloorChoiceProcedureRefs" in question
          ? question.attackDamageDieFloorChoiceProcedureRefs?.[0]
          : undefined;
      if (
        (feats.candidates !== undefined) !== (savage !== undefined) ||
        (feats.floor === true) !== (floor !== undefined)
      )
        throw new Error(
          `The damage question offers Savage Attacker ${savage !== undefined}, a floor ${floor !== undefined}.`,
        );
      answer({
        ...damageRollFillWithGroups(question, groups),
        ...(feats.candidates === undefined || savage === undefined
          ? {}
          : {
              weaponDamageDiceRollChoice: {
                procedureRef: savage,
                selection: feats.uses ?? "first",
                candidates: [
                  twoDice(feats.candidates[0]),
                  twoDice(feats.candidates[1]),
                ],
              },
            }),
        ...(floor === undefined
          ? {}
          : {
              attackDamageDieFloorChoice: {
                procedureRef: floor,
                dice: groups.map((dice) =>
                  dice.map((die) =>
                    die < 3 ? ("apply" as const) : ("decline" as const),
                  ),
                ),
              },
            }),
      });
    },
    pushed(id: CombatantId, feet: number) {
      const question = hole("targetChoice");
      if (question.pushRequest?.targetId !== id)
        throw new Error(`Expected a push of ${id}.`);
      answer(
        pushedTargetFill(question, {
          kind: "pushed",
          distanceFeet: movementFeet(feet),
          destinationId: battleTablePositionId("pushed-away"),
          provokesOpportunityAttacks: false,
        }),
      );
    },
    hp: (id: CombatantId) => Number(session.state.combatants.get(id)?.hp),
    cast(spell: string, mode: "cast" | string = "cast") {
      start(
        `${mode} ${spell}`,
        (act) =>
          battleActSpellPresentation(act)?.invocation.spellId === spell &&
          (act.subject.tag !== "actionSpell" ||
            (act.subject.mode.tag === "ready"
              ? act.subject.mode.trigger
              : act.subject.mode.tag) === mode),
      );
    },
    endTurn() {
      start(
        "end turn",
        ({ subject }) =>
          subject.tag === "runtimeCommand" && subject.command === "endTurn",
      );
    },
    decide(responder: CombatantId, choice: BattleInterruptProcedureSelection) {
      submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(decision(responder).next.decisionHole, {
          kind: "resolve",
          responderId: responder,
          choice,
        }),
      });
    },
    decline(responder: CombatantId) {
      submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(decision(responder).next.decisionHole, {
          kind: "decline",
          responderId: responder,
        }),
      });
    },
    reaction: (responder: CombatantId) => decision(responder).choices[0]!,
    use(value: "use" | "decline") {
      const [question] = holes();
      answer(
        question?.kind === "unitFeatureDecision"
          ? unitFeatureDecisionFill(question, value)
          : triggeredUseDecisionFill(hole("triggeredUseDecision"), value),
      );
    },
    damage(...groups: readonly (readonly number[])[]) {
      answer(damageRollFillWithGroups(hole("rolledDice"), groups));
    },
    openHoles(): readonly BattleHole[] {
      const next = frontier();
      return next?.kind === "holes" ? next.holes : [];
    },
    chooseTargets(spell: string, targets: readonly CombatantId[]) {
      const question = hole("spellTargetList");
      const casterId = snapshotBattle(session.state).currentActorId;
      answer(spellTargetListFill(question, casterId, spell, [...targets]));
    },
    aim(at: CombatantId) {
      const choice = hole("targetChoice");
      const fill = targetFill(choice, at);
      answer({
        ...fill,
        spatialFacts: [
          ...(fill.spatialFacts ?? []),
          ...visibleDamageSources(choice),
        ],
      });
    },
    /** The d20s, in the mode the battle asks for; `dice` is what other dice add. */
    attackRoll(d20s: readonly [number, number?], dice = 0) {
      const question = hole("attackRoll");
      const mode = question.rollMode ?? "normal";
      const [first, other] = d20s;
      if ((mode === "normal") !== (other === undefined))
        throw new Error(`The battle asks for a ${mode} roll.`);
      const natural =
        other === undefined
          ? first
          : mode === "advantage"
            ? Math.max(first, other)
            : Math.min(first, other);
      answer(
        attackRollFill(question, {
          total: natural + Number(question.attackBonus) + dice,
          naturalD20: natural,
          ...(other === undefined
            ? {}
            : { rollMode: mode, rolledD20s: { first, second: other } }),
        }),
      );
    },
    concentrate(succeeded: boolean) {
      answer(
        concentrationSavingThrowFill(
          hole("concentrationSavingThrow"),
          succeeded,
        ),
      );
    },
    save(who: CombatantId, succeeded: boolean) {
      const question = hole("savingThrowOutcome");
      answer({
        ...savingThrowOutcomeFill(question, [
          { targetId: who, succeeded, withoutRoll: true },
        ]),
        ...spatialFactsOf(question),
      });
    },
    order(...labels: readonly string[]) {
      answer(
        simultaneousEffectOrderFill(hole("simultaneousEffectOrder"), labels),
      );
    },
    /** The Wisdom save of a creature that aims at one under Sanctuary. */
    ward(outcome: "succeeds" | CombatantId) {
      const question = hole("targetingSaveInterdictionOutcome");
      if (outcome === "succeeds")
        return answer(wardSaveFill(question, "passes"));
      if (!("attack" in question) || question.attack === undefined)
        throw new Error("Expected the weapon attack that the ward stops.");
      const { actorId, selection } = question.attack;
      answer(
        wardSaveFill(question, {
          newTargetId: outcome,
          spatialFacts: [
            attackTargetDistanceSpatialFact(
              actorId,
              outcome,
              selection,
              movementFeet(5),
            ),
            ...visibleDamageSources(question),
          ],
        }),
      );
    },
    castReaction(responder: CombatantId) {
      const choice = decision(responder).choices[0]!;
      if (
        choice.kind !== "nestedProcedure" ||
        choice.subject.command !== "castTriggeredReactionSpell"
      )
        throw new Error(`Expected a Reaction spell, got ${questions().join()}`);
      return {
        procedureRef: choice.subject.procedureRef,
        initialHoles: choice.initialHoles,
      };
    },
    /** Casts Hellish Rebuke at the creature that dealt the damage. */
    rebuke(
      responder: CombatantId,
      at: CombatantId,
      succeeded: boolean,
      dice: readonly [number, number],
    ) {
      const choice = this.castReaction(responder);
      const save = findHole(choice.initialHoles, "savingThrowOutcome");
      this.decide(responder, {
        kind: "castTriggeredReactionSpell",
        procedureRef: choice.procedureRef,
        fills: [
          {
            ...savingThrowOutcomeFill(save, [
              { targetId: at, succeeded, withoutRoll: true },
            ]),
            ...spatialFactsOf(save),
          },
          damageRollFillWithGroups(
            findHole(choice.initialHoles, "rolledDice"),
            [dice],
          ),
        ],
      });
    },
    shield(responder: CombatantId) {
      this.decide(responder, {
        kind: "castTriggeredReactionSpell",
        procedureRef: this.castReaction(responder).procedureRef,
        fills: [],
      });
    },
  };
}

const twoDice = ([first, other]: readonly [number, number]) => ({
  results: [DieRollResult(first), DieRollResult(other)] as const,
});

export type Table = ReturnType<typeof playTable>;

/** The current creature's attack with its main weapon. */
export function attackWith(table: Table, weapon: string) {
  const { state } = table.session();
  const subject = characterAttackSubjectForTest(
    state,
    snapshotBattle(state).currentActorId,
    weapon,
  );
  table.start(`attack with ${weapon}`, (act) =>
    sameBattleSubject(act.subject, subject),
  );
}

/** The Light property's extra attack, part of the Attack action with Nick. */
export function nickAttack(table: Table) {
  table.start(
    "the Nick extra attack",
    ({ subject }) => subject.tag === "attackActionOffHandAttack",
  );
}

/** Ends turns, answering nothing, until the creature's own turn begins. */
export function endTurnsUntil(table: Table, id: CombatantId) {
  for (let turns = 0; turns < 6; turns += 1) {
    if (snapshotBattle(table.session().state).currentActorId === id) return;
    table.endTurn();
    if (!table.settled())
      throw new Error(`Asked at a turn's end: ${table.questions().join()}`);
  }
  throw new Error(`${id}'s turn never came.`);
}

/** Casts a spell whose targets all fail its save, up to its damage dice. */
export function castOn(
  table: Table,
  spell: string,
  targets: readonly CombatantId[],
  damage: readonly (readonly number[])[] = [],
) {
  table.cast(spell);
  for (let asked = 0; asked < 6 && !table.settled(); asked += 1) {
    const kinds = table.openHoles().map(({ kind }) => kind);
    if (kinds.includes("targetChoice")) table.aim(targets[0]!);
    else if (kinds.includes("spellTargetList"))
      table.chooseTargets(spell, targets);
    else if (kinds.includes("spellAreaChoice"))
      table.answer(spikeGrowthAreaFill(table.hole("spellAreaChoice")));
    else if (kinds.includes("savingThrowOutcome"))
      table.save(targets[0]!, false);
    else if (kinds.includes("rolledDice") && damage.length > 0)
      table.damage(...damage);
    else return;
  }
}

/** Moves the current creature 5 feet, with what the table says of the way. */
export function walkFiveFeet(
  table: Table,
  segment: Omit<Parameters<typeof testMovementPath>[0], "distanceFeet"> = {},
  areaDifficultTerrain?: Parameters<
    typeof movementFill
  >[1]["areaDifficultTerrain"],
) {
  table.start(
    "move",
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "move",
  );
  table.answer(
    movementFill(table.hole("movement"), {
      path: testMovementPath({ distanceFeet: 5, ...segment }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain,
    }),
  );
}

type DamageSourceRequests = {
  readonly damageTakenReactionRequests?: readonly BattleDamageTakenReactionRequest[];
};

/** Every reactor sees the creature that deals the damage. */
function visibleDamageSources(hole: BattleHole) {
  const requests =
    "damageTakenReactionRequests" in hole
      ? ((hole as DamageSourceRequests).damageTakenReactionRequests ?? [])
      : [];
  return requests.map(({ requiresVisibleSource: _asked, ...request }) => ({
    ...request,
    reactorCanSeeSource: true,
  }));
}

function spatialFactsOf(hole: BattleHole) {
  const facts = visibleDamageSources(hole);
  return facts.length === 0 ? {} : { spatialFacts: facts };
}
