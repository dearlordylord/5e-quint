import {
  battleObjectId,
  battleTablePositionId,
  combatantId,
} from "@dnd/battle-runtime";
import {
  attackExecutionSelectionForOption,
  attackExecutionWeaponDelivery,
} from "../../../battle-runtime/src/battle-action-options.ts";
import { movementFeet, resourceCount } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import longbowInput from "../../../surface/content/weapon_longbow.json";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  attackTargetFill,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  pushedTargetFill,
  requireResolved,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  admitCharacterWeaponAttackExecutionWeapon,
  testDaggerAttack,
  testLongswordAttack,
  wizardSpellcasting,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "../../../battle-runtime/src/battle-effect-occurrence-allocation.test-support.ts";
import { battleRuntimeSessionWithState } from "../../../battle-runtime/src/battle-runtime-context.ts";
import {
  attackSubject,
  battleSessionWith,
  monster,
} from "../../../battle-runtime/src/stat-block-attack-rider.test-support.ts";
import {
  windWallCast,
  windWallEffect,
  windWallUnitId,
} from "../../../battle-runtime/src/wind-wall.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { weaponMasteryCleaveTargetHole } from "../../../battle-runtime/src/battle-reducer/attack-roll.ts";
import { attackActionOptionsForActor } from "../../../battle-runtime/src/battle-reducer/attack-damage-apply.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { createMcpPlaySessionRoot } from "../composition-root.ts";
import { BattleResolutionOutputSchema } from "../battle-tool-output.ts";
import { jsonContentPayload } from "../tool-content.ts";
import { CHATGPT_EXECUTION_TOOLS } from "./tool-surface.ts";
import {
  ALLY_BESIDE_TARGET_INSTRUCTION,
  ATTACK_SIGHT_INSTRUCTION,
  FORCED_MOVEMENT_INSTRUCTION,
  NO_TARGET_INSTRUCTION,
  PROJECTILE_DEFLECTION_INSTRUCTION,
  STRAIGHT_MOVEMENT_INSTRUCTION,
} from "../battle-table-fact-instructions.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";
import { chatGptBattleGuidance } from "../../test-support/chatgpt-battle-guidance.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";

for (const actor of ["character", "statBlock"] as const) {
  for (const range of ["melee", "ranged"] as const) {
    test(`${actor} ${range} target has a constructive bound distance contract`, () => {
      const root = createMcpPlaySessionRoot();
      const characterRanged = actor === "character" && range === "ranged";
      const characterWeapon = characterRanged ? "Longbow" : "Longsword";
      const longbow = decodeUnitRecordSync(longbowInput);
      if (longbow.kind !== "weapon") throw new Error("Expected SRD Longbow");
      const session = startBattleSessionRight({
        battleId: battleId(`synthetic-current-target-${actor}-${range}`),
        combatants: [
          characterSeed({
            initiative: actor === "character" ? 20 : 10,
            attack: !characterRanged
              ? testLongswordAttack()
              : {
                  ...testLongswordAttack(),
                  ...admitCharacterWeaponAttackExecutionWeapon(
                    longbow,
                    battleObjectId("synthetic-longbow"),
                  ),
                  ability: "dex",
                },
            ammunitionStocks: [
              { ammunition: "arrow", remaining: resourceCount(20) },
            ],
            ...(characterRanged
              ? { characterUnitRefs: [{ unit: longbow, supportProfiles: [] }] }
              : {}),
          }),
          statBlockCreatureInit({
            initiative: actor === "statBlock" ? 20 : 10,
          }),
        ],
      });
      expect(
        Result.isSuccess(root.sessionStore.storeActiveBattle(session)),
      ).toBe(true);
      const subject =
        actor === "character"
          ? fighterAttackSubject(session.state, characterWeapon)
          : goblinAttackSubject(
              session.state,
              range === "melee" ? "Scimitar" : "Shortbow",
            );
      const selected = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
        jsonContentPayload(
          CHATGPT_EXECUTION_TOOLS.attack.handle(root, { subject }),
        ),
      );
      if (selected.envelope.frontier.kind !== "holes")
        throw new Error("Expected selected target request");
      const hole = selected.envelope.frontier.holes.find(
        (h) => h.kind === "targetChoice",
      );
      if (hole?.kind !== "targetChoice" || hole.attack === undefined)
        throw new Error("Expected canonical attack target");
      const guidance = chatGptBattleGuidance(root);
      if (guidance.kind !== "ordinaryContinuation")
        throw new Error("Expected current continuation");
      const input = guidance.inputs.find((i) => i.holeId === hole.holeId);
      if (input === undefined) throw new Error("Expected target fill contract");
      const validate = createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(input.fillSchema, "current attack target"),
      );
      const maximum =
        hole.attack.targetConstraint.kind === "meleeReach"
          ? hole.attack.targetConstraint.reachFeet
          : hole.attack.targetConstraint.longFeet;
      const targetId = actor === "character" ? goblinId : fighterId;
      const fill = attackTargetFill(
        hole,
        hole.attack.actorId,
        targetId,
        hole.attack.selection,
        [
          {
            kind: "attackTargetCannotSeeAttacker",
            attackerId: hole.attack.actorId,
            targetId,
          },
        ],
        movementFeet(maximum),
      );
      const fact = fill.spatialFacts?.[0];
      if (fact?.kind !== "attackTargetDistance")
        throw new Error("Expected canonical distance witness");
      const proximity = (fill.spatialFacts ?? []).filter(
        (f) => f.kind === "rangedAttackEnemyProximity",
      );
      expect(proximity).toHaveLength(range === "ranged" ? 1 : 0);
      expect(Array.isArray(input.fillSchema.oneOf)).toBe(true);
      expect(input.fillSchema.oneOf).toHaveLength(hole.choices.length);
      if (range === "melee") {
        // A melee target counts no supplemental fact: it needs no proximity
        // fact and refuses any thrown weapon landing.
        expect(JSON.stringify(input.fillSchema)).not.toContain('"maxContains"');
      } else {
        expect(JSON.stringify(input.fillSchema)).toContain('"maxContains":1');
        expect(validate({ ...fill, spatialFacts: [fact] }).valid).toBe(false);
        expect(
          validate({
            ...fill,
            spatialFacts: [fact, ...proximity, ...proximity],
          }).valid,
        ).toBe(false);
      }
      expect(validate(fill).valid).toBe(true);
      const empty = battleInputGuidance({ ...hole, choices: [] })[0];
      if (empty === undefined)
        throw new Error("Expected unavailable target contract");
      expect(
        createDraft2020JsonSchemaValidator().getValidator(
          requireJsonSchema(empty.fillSchema, "no offered targets"),
        )(fill).valid,
      ).toBe(false);
      expect(
        validate({ ...fill, spatialFacts: [fact, ...proximity] }).valid,
      ).toBe(true);
      expect(
        validate({
          ...fill,
          spatialFacts: [{ ...fact, distanceFeet: 0 }, ...proximity],
        }).valid,
      ).toBe(true);
      const before = root.sessionStore.snapshot();
      for (const qualification of proximity) {
        for (const change of [
          { attackerId: targetId },
          {
            procedureRef: battleProcedureExecutionRefForTest(
              "synthetic-foreign-attack",
            ),
          },
        ]) {
          const invalidFill = {
            ...fill,
            spatialFacts: [
              fact,
              qualification,
              { ...qualification, ...change },
            ],
          };
          expect(validate(invalidFill).valid).toBe(false);
          const rejected = Schema.decodeUnknownSync(
            BattleResolutionOutputSchema,
          )(
            jsonContentPayload(
              CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
                fill: invalidFill,
              }),
            ),
          );
          expect(rejected.result).toMatchObject({
            tag: "invalid",
            reason: "invalidFill",
          });
          expect(root.sessionStore.snapshot()).toEqual(before);
        }
      }
      // A chosen Reaction attack takes the true distance also where it can't reach.
      const [reaction] = battleInputGuidance({
        ...hole,
        attack: { ...hole.attack, endsReactionIfImpossible: true },
      });
      expect(
        createDraft2020JsonSchemaValidator().getValidator(
          requireJsonSchema(reaction?.fillSchema, "chosen Reaction attack"),
        )({
          ...fill,
          spatialFacts: [
            { ...fact, distanceFeet: movementFeet(maximum + 1) },
            ...proximity,
          ],
        }).valid,
      ).toBe(true);
      const selectionChange =
        "statBlockDamageSelection" in fact
          ? { statBlockDamageSelection: [] }
          : { attackAbility: fact.attackAbility === "str" ? "dex" : "str" };
      for (const change of [
        { kind: "attackTargetWithinReach" },
        { actorId: targetId },
        { targetId: hole.attack.actorId },
        { procedureRef: `${fact.procedureRef}:stale` },
        { distanceFeet: maximum + 1 },
        { distanceFeet: -1 },
        selectionChange,
      ]) {
        const invalidFill = {
          ...fill,
          spatialFacts: [{ ...fact, ...change }, ...proximity],
        };
        expect(validate(invalidFill).valid).toBe(false);
        const rejected = CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(
          root,
          { fill: invalidFill },
        );
        if (!("isError" in rejected && rejected.isError === true)) {
          expect(
            Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
              jsonContentPayload(rejected),
            ).result.tag,
          ).toBe("invalid");
        }
        expect(root.sessionStore.snapshot()).toEqual(before);
      }
      expect(validate({ ...fill, value: "synthetic-unoffered" }).valid).toBe(
        false,
      );
      expect(
        validate({ ...fill, spatialFacts: [fact, fact, ...proximity] }).valid,
      ).toBe(false);
      const completed = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
        jsonContentPayload(
          CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, { fill }),
        ),
      );
      expect(completed.result.tag).toBe("needsHoles");
      if (completed.envelope.frontier.kind !== "holes")
        throw new Error("Expected next attack roll");
      expect(
        completed.envelope.frontier.holes.some((h) => h.kind === "attackRoll"),
      ).toBe(true);
    });
  }
}

/** An attack selected through ChatGPT, and what its target question tells. */
function selectedAttackTarget(
  session: ReturnType<typeof startBattleSessionRight>,
  subject: object,
) {
  const root = createMcpPlaySessionRoot();
  expect(Result.isSuccess(root.sessionStore.storeActiveBattle(session))).toBe(
    true,
  );
  const selected = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
    jsonContentPayload(
      CHATGPT_EXECUTION_TOOLS.attack.handle(root, { subject }),
    ),
  );
  if (selected.envelope.frontier.kind !== "holes")
    throw new Error("Expected selected target request");
  const hole = selected.envelope.frontier.holes.find(
    (h) => h.kind === "targetChoice",
  );
  if (hole?.kind !== "targetChoice" || hole.attack === undefined)
    throw new Error("Expected canonical attack target");
  return { root, hole, attack: hole.attack, ...inputFor(root, hole.holeId) };
}

/** What ChatGPT is told of a pending hole, with a validator of its fill. */
function inputFor(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  holeId: string,
) {
  const guidance = chatGptBattleGuidance(root);
  if (guidance.kind !== "ordinaryContinuation")
    throw new Error("Expected current continuation");
  const input = guidance.inputs.find((i) => i.holeId === holeId);
  if (input === undefined) throw new Error("Expected target fill contract");
  return {
    instructions: input.instructions,
    validate: createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(input.fillSchema, "attack target"),
    ),
  };
}

/** A fighter's Dagger target fill and its advertised fill schema validator. */
function daggerTargetContract(delivery: "thrown" | "melee") {
  const dagger = testDaggerAttack();
  const session = startBattleSessionRight({
    battleId: battleId(`synthetic-${delivery}-target-contract`),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: dagger,
        selectedLoadout: {
          weapon: {
            itemId: dagger.weaponObjectId,
            unitId: parseSharedUnitId("weapon_dagger"),
            grip: "one_handed",
          },
        },
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const option = attackActionOptionsForActor(session.state, fighterId).find(
    (attack) =>
      attack.kind === "weapon" &&
      (attackExecutionWeaponDelivery(attack) ?? "melee") === delivery,
  );
  if (option?.kind !== "weapon") throw new Error(`Expected ${delivery} Dagger`);
  const { hole, attack, validate } = selectedAttackTarget(session, {
    tag: "action" as const,
    actorId: fighterId,
    action: "attack" as const,
    ...attackExecutionSelectionForOption(option),
  });
  const fill = attackTargetFill(
    hole,
    attack.actorId,
    goblinId,
    attack.selection,
    [],
    movementFeet(delivery === "thrown" ? 20 : 5),
  );
  return { hole, attack, fill, validate };
}

test("a thrown weapon target requires one landing fact scoped to its attack", () => {
  const { attack, fill, validate } = daggerTargetContract("thrown");
  expect(attack.requiresThrownWeaponLanding).toBe(true);
  const facts = fill.spatialFacts ?? [];
  const landing = facts.filter((f) => f.kind === "thrownWeaponLanding");
  const others = facts.filter((f) => f.kind !== "thrownWeaponLanding");
  expect(landing).toHaveLength(1);

  expect(validate(fill).valid).toBe(true);
  expect(validate({ ...fill, spatialFacts: others }).valid).toBe(false);
  expect(
    validate({ ...fill, spatialFacts: [...others, ...landing, ...landing] })
      .valid,
  ).toBe(false);
  expect(
    validate({
      ...fill,
      spatialFacts: [
        ...others,
        ...landing.map((f) => ({
          ...f,
          procedureRef: `${f.procedureRef}:stale`,
        })),
      ],
    }).valid,
  ).toBe(false);
  expect(
    validate({
      ...fill,
      spatialFacts: [
        ...others,
        ...landing.map((f) => ({ ...f, attackerId: goblinId })),
      ],
    }).valid,
  ).toBe(false);
  // The runtime takes exactly one landing fact in all, so a second one for
  // another attacker is refused beside the scoped one.
  expect(
    validate({
      ...fill,
      spatialFacts: [
        ...others,
        ...landing,
        ...landing.map((f) => ({ ...f, attackerId: goblinId })),
      ],
    }).valid,
  ).toBe(false);
});

test("a melee weapon target refuses a thrown weapon landing fact", () => {
  const { attack, fill, validate } = daggerTargetContract("melee");
  expect(attack.requiresThrownWeaponLanding).toBeUndefined();
  const facts = fill.spatialFacts ?? [];
  expect(facts.some((f) => f.kind === "thrownWeaponLanding")).toBe(false);
  const thrown = daggerTargetContract("thrown").fill.spatialFacts ?? [];
  const landing = thrown
    .filter((f) => f.kind === "thrownWeaponLanding")
    .map((f) => ({ ...f, procedureRef: attack.selection.procedureRef }));
  expect(landing).toHaveLength(1);

  expect(validate(fill).valid).toBe(true);
  expect(
    validate({ ...fill, spatialFacts: [...facts, ...landing] }).valid,
  ).toBe(false);
});

const movedStraight = {
  kind: "attackerMovedStraightTowardTarget",
  attackerId: goblinId,
  targetId: fighterId,
  movedFeet: movementFeet(20),
} as const;
const TABLE_FACT_INSTRUCTIONS = [
  STRAIGHT_MOVEMENT_INSTRUCTION,
  FORCED_MOVEMENT_INSTRUCTION,
  PROJECTILE_DEFLECTION_INSTRUCTION,
];
const tableFactInstructions = (instructions: readonly string[]) =>
  instructions.filter((text) => TABLE_FACT_INSTRUCTIONS.includes(text));
const provide = (
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  fill: unknown,
) =>
  Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
    jsonContentPayload(
      CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, { fill }),
    ),
  );
const asksForTheRoll = (output: ReturnType<typeof provide>) =>
  output.envelope.frontier.kind === "holes" &&
  output.envelope.frontier.holes.some(({ kind }) => kind === "attackRoll");

test.each([
  {
    rule: "a straight move",
    monster: "elk",
    attackName: "Ram",
    told: [STRAIGHT_MOVEMENT_INSTRUCTION],
    facts: [movedStraight],
  },
  {
    rule: "where a push leaves the target",
    monster: "satyr",
    attackName: "Hooves",
    told: [FORCED_MOVEMENT_INSTRUCTION],
    facts: [
      {
        kind: "attackForcedMovement",
        attackerId: goblinId,
        targetId: fighterId,
        disposition: {
          kind: "pushed",
          distanceFeet: movementFeet(10),
          destinationId: battleTablePositionId("synthetic-pushed-to"),
          provokesOpportunityAttacks: false,
        },
      },
    ],
  },
  {
    rule: "nothing more",
    monster: "goblin_warrior",
    attackName: "Scimitar",
    told: [],
    facts: [],
  },
] as const)(
  "$monster's $attackName asks for $rule, and takes it",
  ({ monster: slug, attackName, told, facts }) => {
    const session = battleSessionWith(slug);
    const { root, hole, attack, instructions, validate } = selectedAttackTarget(
      session,
      attackSubject(session.state, attackName),
    );
    const fill = attackTargetFill(
      hole,
      goblinId,
      fighterId,
      attack.selection,
      facts,
    );

    expect(tableFactInstructions(instructions)).toEqual(told);
    expect(validate(fill).valid).toBe(true);
    expect(asksForTheRoll(provide(root, fill))).toBe(true);
  },
);

test.each([
  ["wolf", "Bite", true],
  ["ogre", "Greatclub", false],
] as const)(
  "a target question of a %s tells of sight, and of an ally only for Pack Tactics",
  (slug, attackName, packTactics) => {
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-ally-and-sight-contract"),
      combatants: [
        monster(slug, goblinId, 20),
        characterSeed({ initiative: 10 }),
        monster("ogre", combatantId("synthetic-other"), 1),
      ],
    });
    const { instructions } = selectedAttackTarget(
      session,
      attackSubject(session.state, attackName),
    );

    expect(instructions).toContain(ATTACK_SIGHT_INSTRUCTION);
    expect(instructions.includes(ALLY_BESIDE_TARGET_INSTRUCTION)).toBe(
      packTactics,
    );
  },
);

test("an attack that Sanctuary moves asks for the same facts of its new target", () => {
  const session = startBattleSessionRight({
    battleId: battleId("synthetic-warded-target-contract"),
    combatants: [
      monster("elk", goblinId, 20),
      characterSeed({
        initiative: 10,
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("sanctuary")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      monster("ogre", combatantId("synthetic-other"), 1),
    ],
  });
  const caster = session.state.combatants.get(fighterId);
  const sanctuary =
    caster?.origin.kind === "character"
      ? caster.origin.execution.procedureBindings.find(
          ({ procedure }) =>
            procedure.kind === "spellInvocation" &&
            procedure.execution.procedure === "targetingSaveInterdiction",
        )
      : undefined;
  if (sanctuary === undefined) throw new Error("Expected Sanctuary.");
  const warded = battleRuntimeSessionWithState(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: fighterId,
      effect: {
        kind: "targetingSaveInterdiction",
        sourceProcedureRef: sanctuary.procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      },
    }),
  );
  const { root, hole, attack } = selectedAttackTarget(
    warded,
    attackSubject(warded.state, "Ram"),
  );
  const { frontier } = provide(
    root,
    attackTargetFill(hole, goblinId, fighterId, attack.selection, [
      movedStraight,
    ]),
  ).envelope;
  const ward =
    frontier.kind === "holes"
      ? frontier.holes.find(
          ({ kind }) => kind === "targetingSaveInterdictionOutcome",
        )
      : undefined;

  expect(ward).toMatchObject({
    attack: { straightMovementRiderMinimumFeet: 20 },
  });
  expect(
    ward && tableFactInstructions(inputFor(root, ward.holeId).instructions),
  ).toEqual([STRAIGHT_MOVEMENT_INSTRUCTION]);
});

test.each([
  ["Shortbow", [PROJECTILE_DEFLECTION_INSTRUCTION]],
  ["Scimitar", []],
] as const)(
  "a %s attack past a standing Wind Wall is told of it",
  (weapon, told) => {
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-wall-target-contract"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord(windWallUnitId)],
            spellSlots: [{ spellLevel: 3, count: 1 }],
          }),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const { state } = requireResolved(
      endTurn({
        state: requireResolved(windWallCast(session)).state,
        actorId: fighterId,
      }),
    );
    const { root, hole, attack, instructions, validate } = selectedAttackTarget(
      battleRuntimeSessionWithState(session, state),
      goblinAttackSubject(state, weapon),
    );
    const { effectRef } = windWallEffect(state, fighterId);
    const fill = attackTargetFill(
      hole,
      goblinId,
      fighterId,
      attack.selection,
      [],
      movementFeet(weapon === "Shortbow" ? 30 : 5),
    );
    const [distance, ...facts] = fill.spatialFacts ?? [];
    const deflected = {
      ...fill,
      spatialFacts: [
        { ...distance, projectileDeflectedBy: effectRef },
        ...facts,
      ],
    };

    expect(attack.projectileDeflectingEffectRefs).toEqual(
      weapon === "Shortbow" ? [effectRef] : undefined,
    );
    expect(tableFactInstructions(instructions)).toEqual(told);
    if (weapon === "Shortbow") expect(validate(deflected).valid).toBe(true);
    expect(asksForTheRoll(provide(root, deflected))).toBe(
      weapon === "Shortbow",
    );
  },
);

test("a chosen Cleave's target question says how to answer that there is no target", () => {
  const { state } = startBattleSessionRight({
    battleId: battleId("synthetic-cleave-without-target"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({ initiative: 10 }),
      statBlockCreatureInit({
        combatantId: combatantId("distant-goblin"),
        initiative: 5,
      }),
    ],
  });
  const longsword = attackActionOptionsForActor(state, fighterId).find(
    (attack) => attack.kind === "weapon",
  );
  if (longsword === undefined) throw new Error("Expected a weapon attack.");
  const hole = weaponMasteryCleaveTargetHole(
    state,
    fighterId,
    goblinId,
    longsword,
  );
  const [guidance] = battleInputGuidance(hole);
  const validate = createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidance?.fillSchema, "Cleave target fill"),
  );
  const decline = {
    kind: "unitFeatureDecision",
    holeId: hole.holeId,
    value: "decline",
  };
  expect(validate(decline).valid).toBe(true);
  expect(validate({ ...decline, value: "use" }).valid).toBe(false);
  expect(guidance?.instructions).toContain(NO_TARGET_INSTRUCTION);

  const secondTargetId = combatantId("distant-goblin");
  const request = hole.targetSpatialFactRequest;
  if (request?.kind !== "cleaveSecondTargetWithin5FeetOfFirstTarget")
    throw new Error("Expected what makes a second target.");
  const placed = { ...request, secondTargetId };
  const second = (
    ...facts: NonNullable<Parameters<typeof attackTargetFill>[4]>
  ) => attackTargetFill(hole, fighterId, secondTargetId, undefined, facts);
  expect(validate(second(placed)).valid).toBe(true);
  expect(validate(second()).valid).toBe(false);
  expect(validate(second({ ...placed, secondTargetId: goblinId })).valid).toBe(
    false,
  );
});

const PUSHED_AWAY = {
  kind: "pushed",
  distanceFeet: movementFeet(10),
  destinationId: battleTablePositionId("pushed-away"),
  provokesOpportunityAttacks: false,
} as const;

// SRD 5.2.1 equipment.md:104 (Push): "you can push the creature up to 10 feet
// straight away from yourself if it is Large or smaller."
test("a push's question takes no answer without where its target ends", () => {
  const question = {
    kind: "targetChoice",
    holeId: holeId("push"),
    holeInstanceKey: holeInstanceKey("push"),
    label: "Push, where does the target end after the push?",
    choices: [goblinId],
    pushRequest: {
      pusherId: fighterId,
      targetId: goblinId,
      upToFeet: movementFeet(10),
    },
  } as const;
  const [guidance] = battleInputGuidance(question);
  const validate = createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidance?.fillSchema, "push fill"),
  );
  const pushed = pushedTargetFill(question, PUSHED_AWAY);
  const pushedByAnother = pushedTargetFill(
    {
      ...question,
      pushRequest: { ...question.pushRequest, pusherId: goblinId },
    },
    PUSHED_AWAY,
  );
  expect(validate(pushed).valid).toBe(true);
  expect(validate({ ...pushed, spatialFacts: [] }).valid).toBe(false);
  expect(validate(pushedByAnother).valid).toBe(false);
});

// SRD 5.2.1 rules-glossary.md:842 (Ending a Grapple): "if the distance between
// the Grappled target and the grappler exceeds the grapple's range."
test("a push's question takes the range of the grapple it lists, and of no other", () => {
  const asksAbout = (grapplerId: string) =>
    ({
      kind: "targetChoice",
      holeId: holeId("push"),
      holeInstanceKey: holeInstanceKey("push"),
      label: "Push, where does the target end after the push?",
      choices: [goblinId],
      pushRequest: {
        pusherId: fighterId,
        targetId: goblinId,
        upToFeet: movementFeet(10),
        grappleRangeRequests: [
          {
            kind: "grappleRangeAfterPush",
            grapplerId: combatantId(grapplerId),
            targetId: goblinId,
            rangeFeet: movementFeet(10),
          },
        ],
      },
    }) as const;
  const [guidance] = battleInputGuidance(asksAbout("bugbear"));
  const validate = createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidance?.fillSchema, "push fill"),
  );
  const about = (grapplerId: string) =>
    pushedTargetFill(asksAbout(grapplerId), PUSHED_AWAY);
  expect(validate(about("bugbear")).valid).toBe(true);
  expect(validate(about("ogre")).valid).toBe(false);
});

// SRD 5.2.1 classes.md:5180 (Deflect Attacks): "choose a creature you can see
// within 5 feet of yourself if the attack was a melee attack or a creature you
// can see within 60 feet of yourself that isn't behind Total Cover if the attack
// was a ranged attack."
test.each([
  ["meleeRedirectTargetWithin5Feet", "it is within 5 feet of sourceId"],
  [
    "rangedRedirectTargetWithin60FeetWithoutTotalCover",
    "it is within 60 feet of sourceId and not behind Total Cover from it",
  ],
] as const)("%s says from whom its distance counts", (kind, confirmed) => {
  const [guidance] = battleInputGuidance({
    kind: "targetChoice",
    holeId: holeId("redirect-target"),
    holeInstanceKey: holeInstanceKey("redirect-target"),
    label: "Redirect target",
    choices: [goblinId],
    targetSpatialFactRequest: { kind, sourceId: fighterId },
  });
  expect(guidance?.instructions.join(" ")).toContain(
    `confirming that ${confirmed}.`,
  );
});
