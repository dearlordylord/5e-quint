// SRD 5.2.1 classes.md:9042, "Agonizing Blast": "Choose one of your known
// Warlock cantrips that deals damage. You can add your Charisma modifier to
// that spell's damage rolls." classes.md:9083, "Eldritch Spear": "When you
// cast that spell, its range increases by a number of feet equal to 30 times
// your Warlock level." classes.md:9207, "Repelling Blast": "When you hit a
// Large or smaller creature with that cantrip, you can push the creature up to
// 10 feet straight away from you." Each Warlock is created and brought into a
// battle through the public route.
import {
  battleActSpellPresentation,
  battleTablePositionId,
  cantripSpellInvocationRef,
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type CantripSpellProcedure,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  type CharacterBuild,
  type CharacterProgression,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  battleProcedureExecutionRefForHole,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCombatant,
  requireHole,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";
import { CLASS_CANTRIP_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";

const warlockId = combatantId("warlock");
const ogreId = combatantId("ogre");
const giantId = combatantId("giant");
const ELDRITCH_BLAST = unitId("eldritch_blast");
const CHILL_TOUCH = unitId("chill_touch");
const POISON_SPRAY = unitId("poison_spray");
const WARLOCK = classUnitId(unitId("class_warlock"));
const SORCERER = classUnitId(unitId("class_sorcerer"));

type TargetChoiceHole = Extract<BattleHole, { readonly kind: "targetChoice" }>;
type CastAct = AvailableBattleAct & {
  readonly subject: Extract<
    AvailableBattleAct["subject"],
    { readonly tag: "actionSpell" }
  >;
};

function warlockProgression(
  levels: readonly (typeof WARLOCK | typeof SORCERER)[],
): CharacterProgression {
  const [startingClass, ...rest] = levels;
  if (startingClass === undefined) throw new Error("No class level.");
  return {
    startingClass,
    advancements: rest.map((levelClass) => ({
      classUnitId: levelClass,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
    })),
  };
}

/** A Warlock created with these cantrips and Eldritch Invocations. */
function createdWarlock(input: {
  readonly invocations: readonly string[];
  readonly cantrips: readonly string[];
  readonly levels?: readonly (typeof WARLOCK | typeof SORCERER)[];
  readonly sorcererCantrips?: readonly string[];
  readonly charisma?: 8 | 15;
}): CharacterBuild {
  const result = finalizeCharacterDraft({
    unitLibrary,
    draft: completeSupportedProgressionDraft({
      draftId: "draft:warlock-cantrip-invocations",
      unitLibrary,
      speciesUnitId: unitId("species_human"),
      progression: warlockProgression(
        input.levels ?? [WARLOCK, WARLOCK, WARLOCK, WARLOCK, WARLOCK],
      ),
      standardArrayAssignment:
        input.charisma === 8
          ? { str: 15, dex: 14, con: 13, int: 10, wis: 12, cha: 8 }
          : { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
      fixtureOptionIds: (source) => {
        if (source.choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY)
          return input.invocations.map(creationChoiceOptionId);
        if (source.choiceKey === CLASS_CANTRIP_CHOICE_KEY)
          return (
            source.unitId === "class_sorcerer"
              ? (input.sorcererCantrips ?? [])
              : input.cantrips
          ).map(creationChoiceOptionId);
        return manifestFixtureOptionIds(source);
      },
    }),
  });
  if (result.tag !== "ready")
    throw new Error(`Character creation: ${JSON.stringify(result)}`);
  return result.build;
}

function battleWith(build: CharacterBuild): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: "battle:warlock-cantrip-invocations",
    characters: [
      characterSheet({
        characterIdText: "character:warlock-cantrip-invocations",
        combatantId: warlockId,
        build,
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        ogreId,
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
      monsterBattleInput(
        giantId,
        5,
        srdStatBlock(statBlockId("stat_block_hill_giant")),
      ),
    ],
  });
}

function castAct(
  session: BattleRuntimeSession,
  spell: typeof ELDRITCH_BLAST,
  procedure: CantripSpellProcedure,
  className: "sorcerer" | "warlock" = "warlock",
): CastAct {
  const expected = cantripSpellInvocationRef(spell, procedure);
  if (expected.tag !== "cantrip") throw new Error("Expected a cantrip.");
  const act = discoverBattleActs(session).find(
    (candidate): candidate is CastAct =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.actorId === warlockId &&
      candidate.subject.mode.tag === "cast" &&
      candidate.summary.startsWith("Use ") &&
      isCantripCastAs(candidate, expected.spellId, className),
  );
  if (act === undefined) throw new Error(`No act casts ${spell}.`);
  return act;
}

function isCantripCastAs(
  act: AvailableBattleAct,
  spell: string,
  className: "sorcerer" | "warlock",
): boolean {
  const invocation = battleActSpellPresentation(act)?.invocation;
  return (
    invocation?.tag === "cantrip" &&
    invocation.spellId === spell &&
    invocation.source.tag === "classSpellcasting" &&
    // A single-class caster's cantrips name no class.
    ("className" in invocation.source
      ? invocation.source.className === className
      : className === "warlock")
  );
}

function targetHoles(act: CastAct): readonly TargetChoiceHole[] {
  return act.initialHoles.filter(
    (hole): hole is TargetChoiceHole => hole.kind === "targetChoice",
  );
}

function targetFill(
  hole: TargetChoiceHole,
  targetId: CombatantId,
  distanceFeet = 30,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const procedureRef = battleProcedureExecutionRefForHole(hole);
  const request = hole.spellTargetSpatialFactRequest;
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: warlockId,
        targetId,
        sourceProcedureRef: procedureRef,
        ...(request?.requiresExactDistance === true
          ? { distanceFeet: movementFeet(distanceFeet) }
          : {}),
      },
      ...(request?.requiresEnemyProximityQualification === true
        ? [
            {
              kind: "rangedAttackEnemyProximity" as const,
              attackerId: warlockId,
              procedureRef,
              enemies: [],
            },
          ]
        : []),
    ],
  };
}

function pushFill(
  hole: TargetChoiceHole,
  targetId: CombatantId,
  distanceFeet: number,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "attackForcedMovement",
        attackerId: warlockId,
        targetId,
        disposition: {
          kind: "pushed",
          distanceFeet: movementFeet(distanceFeet),
          destinationId: battleTablePositionId("repelled"),
          provokesOpportunityAttacks: false,
        },
      },
    ],
  };
}

/** The target answer, with the Ogre beside the Warlock and seeing it. */
function besideTheOgre(
  fill: Extract<BattleFill, { readonly kind: "targetChoice" }>,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "rangedAttackEnemyProximity"
        ? {
            ...fact,
            enemies: [
              {
                enemyId: ogreId,
                distanceFeet: movementFeet(5),
                enemyCanSeeAttacker: true,
              },
            ],
          }
        : fact,
    ),
  };
}

function hitPoints(state: BattleState, id: CombatantId): number {
  return Number(requireCombatant(state, id).hp);
}

/** Answers each question of a cast in turn with the next answer that fits. */
function play(
  state: BattleState,
  act: CastAct,
  answer: (hole: BattleHole, fills: readonly BattleFill[]) => BattleFill,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  const fills: BattleFill[] = [];
  for (let step = 0; step < 40; step++) {
    const result = resolveBattleSubject({ state, subject: act.subject, fills });
    if (result.tag === "resolved") return result;
    if (result.tag !== "needsHoles")
      throw new Error(`Cast stopped: ${JSON.stringify(result)}`);
    const holes =
      result.frontier.kind === "holes"
        ? result.frontier.holes
        : [result.frontier.decisionHole];
    const [hole] = holes;
    if (hole === undefined) throw new Error("No question asked.");
    fills.push(answer(hole, fills));
  }
  throw new Error("The cast asked too many questions.");
}

/** Charisma 15 from the standard array, which no other choice raises. */
const CHARISMA_MODIFIER = 2;

const AGONIZING_TWICE = {
  invocations: [
    "agonizing_blast:eldritch_blast",
    "agonizing_blast:chill_touch",
    "pact_of_the_tome",
    "eldritch_mind",
    "devils_sight",
  ],
  cantrips: ["eldritch_blast", "chill_touch", "mage_hand"],
};

describe("Agonizing Blast", () => {
  test("adds the Charisma modifier once to each beam that hits, not doubled on a Critical Hit", () => {
    const session = battleWith(createdWarlock(AGONIZING_TWICE));
    const charisma = CHARISMA_MODIFIER;
    const act = castAct(session, ELDRITCH_BLAST, "spellAttackSequence");
    const beams = targetHoles(act);
    expect(beams).toHaveLength(2);
    const rolls = [
      { total: 20, naturalD20: 15 },
      { total: 25, naturalD20: 20 },
    ];
    let attack = 0;
    const resolved = play(session.state, act, (hole, fills) => {
      if (hole.kind === "targetChoice" && fills.length < beams.length)
        return targetFill(hole, ogreId);
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, rolls[attack++] ?? rolls[0]!);
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(
          hole,
          "critical" in hole && hole.critical ? [[6], [4]] : [[6]],
        );
      throw new Error(`Unexpected question ${hole.kind}.`);
    });
    expect(
      hitPoints(session.state, ogreId) - hitPoints(resolved.state, ogreId),
    ).toBe(6 + charisma + (6 + 4 + charisma));
  });

  // ASSUMPTIONS.md A191: a modifier below 0 isn't added.
  test("adds nothing for a Charisma modifier below 0", () => {
    const session = battleWith(
      createdWarlock({ ...AGONIZING_TWICE, charisma: 8 }),
    );
    const act = castAct(session, CHILL_TOUCH, "spellAttackDamage");
    const resolved = play(session.state, act, (hole) => {
      if (hole.kind === "targetChoice") return targetFill(hole, ogreId);
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, { total: 20, naturalD20: 15 });
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[3, 2]]);
      throw new Error(`Unexpected question ${hole.kind}.`);
    });
    expect(
      hitPoints(session.state, ogreId) - hitPoints(resolved.state, ogreId),
    ).toBe(5);
  });

  test("works for a second cantrip it was taken for, and not for another", () => {
    const twice = battleWith(createdWarlock(AGONIZING_TWICE));
    const once = battleWith(
      createdWarlock({
        ...AGONIZING_TWICE,
        invocations: [
          "agonizing_blast:eldritch_blast",
          "pact_of_the_tome",
          "eldritch_mind",
          "devils_sight",
          "armor_of_shadows",
        ],
      }),
    );
    const chillTouchDamage = (session: BattleRuntimeSession) => {
      const act = castAct(session, CHILL_TOUCH, "spellAttackDamage");
      const resolved = play(session.state, act, (hole) => {
        if (hole.kind === "targetChoice") return targetFill(hole, ogreId);
        if (hole.kind === "attackRoll")
          return attackRollFill(hole, { total: 20, naturalD20: 15 });
        if (hole.kind === "rolledDice")
          return damageRollFillWithGroups(hole, [[3, 2]]);
        throw new Error(`Unexpected question ${hole.kind}.`);
      });
      return (
        hitPoints(session.state, ogreId) - hitPoints(resolved.state, ogreId)
      );
    };
    expect(chillTouchDamage(twice)).toBe(5 + CHARISMA_MODIFIER);
    expect(chillTouchDamage(once)).toBe(5);
  });
});

describe("Eldritch Spear", () => {
  const ranges = (
    session: BattleRuntimeSession,
    spell: typeof ELDRITCH_BLAST,
    procedure: CantripSpellProcedure,
    className: "sorcerer" | "warlock" = "warlock",
  ) =>
    targetHoles(castAct(session, spell, procedure, className)).map(
      (hole) => hole.spellTargetSpatialFactRequest?.rangeFeet,
    );

  test("a Warlock 5 reaches 120 + 30 x 5 = 270 feet with Eldritch Blast, not 275, and its Poison Spray keeps 30", () => {
    const session = battleWith(
      createdWarlock({
        invocations: [
          "eldritch_spear:eldritch_blast",
          "pact_of_the_tome",
          "eldritch_mind",
          "devils_sight",
          "armor_of_shadows",
        ],
        cantrips: ["eldritch_blast", "poison_spray", "mage_hand"],
      }),
    );
    const act = castAct(session, ELDRITCH_BLAST, "spellAttackSequence");
    const beams = targetHoles(act);
    for (const beam of beams)
      expect(beam.spellTargetSpatialFactRequest?.rangeFeet).toBe(270);
    const at = (feet: number) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: beams.map((beam) => targetFill(beam, ogreId, feet)),
      });
    expect(requireHole(at(270), "attackRoll")).toBeDefined();
    expect(at(275).tag).toBe("invalid");
    expect(ranges(session, POISON_SPRAY, "spellAttackDamage")).toEqual([30]);
  });

  test("taken twice, it adds 150 feet to Eldritch Blast and to Poison Spray", () => {
    const session = battleWith(
      createdWarlock({
        invocations: [
          "eldritch_spear:eldritch_blast",
          "eldritch_spear:poison_spray",
          "eldritch_mind",
          "devils_sight",
          "armor_of_shadows",
        ],
        cantrips: ["eldritch_blast", "poison_spray", "mage_hand"],
      }),
    );
    expect(ranges(session, ELDRITCH_BLAST, "spellAttackSequence")).toEqual([
      270, 270,
    ]);
    expect(ranges(session, POISON_SPRAY, "spellAttackDamage")).toEqual([180]);
  });

  test("a Warlock 3 / Sorcerer 2 adds 30 x 3 = 90 feet, and not to the Poison Spray it casts as a Sorcerer", () => {
    const session = battleWith(
      createdWarlock({
        levels: [WARLOCK, WARLOCK, WARLOCK, SORCERER, SORCERER],
        invocations: [
          "eldritch_spear:eldritch_blast",
          "eldritch_spear:poison_spray",
          "eldritch_mind",
        ],
        cantrips: ["eldritch_blast", "poison_spray"],
        sorcererCantrips: ["poison_spray", "fire_bolt", "light", "mage_hand"],
      }),
    );
    expect(ranges(session, ELDRITCH_BLAST, "spellAttackSequence")).toEqual([
      210, 210,
    ]);
    expect(ranges(session, POISON_SPRAY, "spellAttackDamage")).toEqual([120]);
    expect(
      ranges(session, POISON_SPRAY, "spellAttackDamage", "sorcerer"),
    ).toEqual([30]);
  });
});

describe("Repelling Blast", () => {
  const repelling = {
    invocations: [
      "repelling_blast:eldritch_blast",
      "repelling_blast:chill_touch",
      "pact_of_the_tome",
      "eldritch_mind",
      "devils_sight",
    ],
    cantrips: ["eldritch_blast", "chill_touch", "mage_hand"],
  };

  /** Plays Eldritch Blast with both beams at `targetId`, each push `pushFeet`. */
  function blast(
    session: BattleRuntimeSession,
    targetId: CombatantId,
    pushFeet: number,
  ) {
    const act = castAct(session, ELDRITCH_BLAST, "spellAttackSequence");
    const beams = targetHoles(act).length;
    const asked: BattleHole[] = [];
    const resolved = play(session.state, act, (hole, fills) => {
      asked.push(hole);
      if (hole.kind === "targetChoice" && fills.length < beams)
        return targetFill(hole, targetId);
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, { total: 25, naturalD20: 15 });
      if (hole.kind === "triggeredUseDecision")
        return {
          kind: "triggeredUseDecision",
          holeId: hole.holeId,
          value: "use",
        };
      if (hole.kind === "targetChoice")
        return pushFill(hole, targetId, pushFeet);
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[1]]);
      throw new Error(`Unexpected question ${hole.kind}.`);
    });
    return { resolved, asked };
  }

  test("each beam that hits a Large creature offers a push of up to 10 feet, and two beams push it twice", () => {
    const session = battleWith(createdWarlock(repelling));
    const { resolved, asked } = blast(session, ogreId, 10);
    const offers = asked.filter((hole) => hole.kind === "triggeredUseDecision");
    expect(offers).toHaveLength(2);
    expect(offers[0]).toMatchObject({
      label: "Repelling Blast",
      actorId: warlockId,
    });
    const pushQuestions = asked.filter(
      (hole): hole is TargetChoiceHole =>
        hole.kind === "targetChoice" && hole.pushRequest !== undefined,
    );
    expect(pushQuestions).toHaveLength(2);
    expect(pushQuestions[0]?.pushRequest).toEqual({
      pusherId: warlockId,
      targetId: ogreId,
      upToFeet: 10,
    });
    expect(resolved.shovePushes).toMatchObject([
      { targetId: ogreId, disposition: { kind: "pushed", distanceFeet: 10 } },
      { targetId: ogreId, disposition: { kind: "pushed", distanceFeet: 10 } },
    ]);
  });

  // rules-glossary.md:842 (Grappled): the condition ends "if the distance
  // between the Grappled target and the grappler exceeds the grapple's range."
  test("the second beam's push ends a 10-foot grapple, counted from where the first push left the creature", () => {
    const session = battleWith(createdWarlock(repelling));
    const grappled = (state: BattleState): BattleState => ({
      ...state,
      grapples: [
        {
          grapplerId: ogreId,
          targetId: warlockId,
          escapeDc: difficultyClass(13),
          reachFeet: movementFeet(10),
          hand: "left",
        },
      ],
    });
    const act = castAct(session, ELDRITCH_BLAST, "spellAttackSequence");
    const beams = targetHoles(act).length;
    const grapplesAfter = (pushes: number) => {
      let pushed = 0;
      return play(grappled(session.state), act, (hole, fills) => {
        if (hole.kind === "targetChoice" && fills.length < beams)
          return targetFill(hole, ogreId, 5);
        if (hole.kind === "attackRoll")
          return attackRollFill(hole, { total: 25, naturalD20: 15 });
        if (hole.kind === "triggeredUseDecision")
          return {
            kind: "triggeredUseDecision",
            holeId: hole.holeId,
            value: pushed++ < pushes ? "use" : "decline",
          };
        if (hole.kind === "targetChoice") return pushFill(hole, ogreId, 5);
        if (hole.kind === "rolledDice")
          return damageRollFillWithGroups(hole, [[1]]);
        throw new Error(`Unexpected question ${hole.kind}.`);
      }).state.grapples;
    };
    // 5 + 5 = 10 feet: the grapple holds. 5 + 5 + 5 = 15 feet: it ends.
    expect(grapplesAfter(1)).toHaveLength(1);
    expect(grapplesAfter(2)).toEqual([]);
  });

  // playing-the-game.md:1084 (Ranged Attacks in Close Combat): "you have
  // Disadvantage on the roll if you are within 5 feet of an enemy who can see
  // you".
  test("a beam that pushes the enemy beside the Warlock away lifts the next beam's Disadvantage", () => {
    const session = battleWith(createdWarlock(repelling));
    const act = castAct(session, ELDRITCH_BLAST, "spellAttackSequence");
    const beams = targetHoles(act).length;
    const rollModes: unknown[] = [];
    play(session.state, act, (hole, fills) => {
      if (hole.kind === "targetChoice" && fills.length < beams)
        return besideTheOgre(targetFill(hole, ogreId, 5));
      if (hole.kind === "attackRoll") {
        rollModes.push(hole.rollMode);
        return attackRollFill(hole, {
          total: 25,
          naturalD20: 15,
          ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
        });
      }
      if (hole.kind === "triggeredUseDecision")
        return {
          kind: "triggeredUseDecision",
          holeId: hole.holeId,
          value: "use",
        };
      if (hole.kind === "targetChoice") return pushFill(hole, ogreId, 10);
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[1]]);
      throw new Error(`Unexpected question ${hole.kind}.`);
    });
    expect(rollModes[0]).toBe("disadvantage");
    expect(rollModes[1]).not.toBe("disadvantage");
  });

  test("refuses a push of more than 10 feet", () => {
    const session = battleWith(createdWarlock(repelling));
    expect(() => blast(session, ogreId, 15)).toThrow("at most 10 feet");
  });

  test("offers no push against a Huge creature", () => {
    const session = battleWith(createdWarlock(repelling));
    const { resolved, asked } = blast(session, giantId, 10);
    expect(asked.some((hole) => hole.kind === "triggeredUseDecision")).toBe(
      false,
    );
    expect(resolved.shovePushes ?? []).toEqual([]);
  });

  test("works for a second cantrip it was taken for", () => {
    const session = battleWith(createdWarlock(repelling));
    const act = castAct(session, CHILL_TOUCH, "spellAttackDamage");
    const resolved = play(session.state, act, (hole, fills) => {
      if (hole.kind === "targetChoice" && fills.length === 0)
        return targetFill(hole, ogreId);
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, { total: 25, naturalD20: 15 });
      if (hole.kind === "triggeredUseDecision")
        return {
          kind: "triggeredUseDecision",
          holeId: hole.holeId,
          value: "use",
        };
      if (hole.kind === "targetChoice") return pushFill(hole, ogreId, 5);
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[1, 1]]);
      throw new Error(`Unexpected question ${hole.kind}.`);
    });
    expect(resolved.shovePushes).toMatchObject([
      { targetId: ogreId, disposition: { kind: "pushed", distanceFeet: 5 } },
    ]);
  });
});

describe("a Sorcerer / Warlock", () => {
  const multiclass = () =>
    battleWith(
      createdWarlock({
        levels: [WARLOCK, WARLOCK, SORCERER],
        invocations: [
          "agonizing_blast:chill_touch",
          "repelling_blast:chill_touch",
          "eldritch_mind",
        ],
        cantrips: ["eldritch_blast", "chill_touch"],
        sorcererCantrips: ["chill_touch", "fire_bolt", "light", "mage_hand"],
      }),
    );

  function chillTouch(
    session: BattleRuntimeSession,
    className: "sorcerer" | "warlock",
  ) {
    const act = castAct(session, CHILL_TOUCH, "spellAttackDamage", className);
    const asked: BattleHole[] = [];
    const resolved = play(session.state, act, (hole, fills) => {
      asked.push(hole);
      if (hole.kind === "targetChoice" && fills.length === 0)
        return targetFill(hole, ogreId);
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, { total: 25, naturalD20: 15 });
      if (hole.kind === "triggeredUseDecision")
        return {
          kind: "triggeredUseDecision",
          holeId: hole.holeId,
          value: "decline",
        };
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[4]]);
      throw new Error(`Unexpected question ${hole.kind}.`);
    });
    return {
      damage:
        hitPoints(session.state, ogreId) - hitPoints(resolved.state, ogreId),
      offers: asked.filter((hole) => hole.kind === "triggeredUseDecision"),
    };
  }

  test("gets nothing on Chill Touch cast as a Sorcerer cantrip", () => {
    const session = multiclass();
    const asSorcerer = chillTouch(session, "sorcerer");
    expect(asSorcerer).toEqual({ damage: 4, offers: [] });
  });

  test("gets both on Chill Touch cast as a Warlock cantrip", () => {
    const session = multiclass();
    const asWarlock = chillTouch(session, "warlock");
    expect(asWarlock.damage).toBe(4 + CHARISMA_MODIFIER);
    expect(asWarlock.offers).toMatchObject([{ label: "Repelling Blast" }]);
  });
});
