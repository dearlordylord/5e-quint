import { statBlockId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  type BoundSupportedAttackActionOption,
  attackExecutionSelectionForOption,
} from "./battle-action-options.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import {
  type BattleState,
  battleId,
  characterSeed,
  discoverBattleActCandidates,
  endTurn,
  fighterId,
  goblinId,
  movementFill,
  readyDeclarationFillForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  type BattleResolutionResult,
  type BattleSubject,
  battleCheckpointFrontierEnvelope,
} from "./index.ts";

/** A Druid 2 in Wolf form, on its turn before a Goblin's. */
function wolfDruidTurn(): BattleState {
  const { state } = startBattleSessionRight({
    battleId: battleId("wild-shape-form-attack-checkpoint"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "druid", level: 2 }],
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
        druidWildShapeAvailableForms: [
          assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_wolf"),
          ),
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const subject = discoverBattleActCandidates(state).find(
    (act) =>
      act.subject.tag === "druidWildShape" &&
      act.subject.action === "assumeForm",
  )?.subject;
  if (subject === undefined) throw new Error("Expected the Wolf form.");
  const disposition = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "wildShapeEquipmentDisposition",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        {
          kind: "wildShapeEquipmentDisposition",
          holeId: disposition.holeId,
          value: {
            formLimbs: { kind: "cannotHandleObjects" },
            choices: disposition.candidates.map((item) => ({
              item,
              disposition: "merges" as const,
            })),
          },
        },
      ],
    }),
  ).state;
}

/** The state in which the table still has a question to answer. */
function awaiting(result: BattleResolutionResult): BattleState {
  if (result.tag !== "needsHoles") throw new Error("Expected a question.");
  return result.state;
}

/** The Goblin walks out of the Druid's reach, which this attack answers. */
function goblinProvokes(
  state: BattleState,
  attack: BoundSupportedAttackActionOption,
): BattleState {
  const goblinTurn = requireResolved(
    endTurn({ state, actorId: fighterId }),
  ).state;
  const subject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  };
  const movement = requireHole(
    resolveBattleSubject({ state: goblinTurn, subject, fills: [] }),
    "movement",
  );
  return awaiting(
    resolveBattleSubject({
      state: goblinTurn,
      subject,
      fills: [
        movementFill(movement, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: fighterId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForOption(attack),
            },
          ],
        }),
      ],
    }),
  );
}

/** The Druid readies the attack, and the trigger is reported. */
function readiedAttackTriggers(
  state: BattleState,
  attack: BoundSupportedAttackActionOption,
): BattleState {
  const subject: BattleSubject = {
    tag: "action",
    actorId: fighterId,
    action: "ready",
  };
  const hole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "readyDeclaration",
  );
  const readied = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        readyDeclarationFillForTest(hole, "the Goblin comes near", {
          kind: "attack",
          selection: attackExecutionSelectionForOption(attack),
        }),
      ],
    }),
  ).state;
  const goblinTurn = requireResolved(
    endTurn({ state: readied, actorId: fighterId }),
  ).state;
  return awaiting(
    resolveBattleSubject({
      state: goblinTurn,
      subject: {
        tag: "runtimeCommand",
        actorId: goblinId,
        command: "reportReadyTrigger",
        readiedActorId: fighterId,
      },
      fills: [],
    }),
  );
}

const encoded = (state: BattleState) =>
  Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
    battleCheckpointFrontierEnvelope(state),
  );
const isAccepted = (envelope: unknown): boolean =>
  Result.isSuccess(
    Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
      envelope,
    ),
  );

const WINDOWS = [
  ["an Opportunity Attack", "opportunityAttack", goblinProvokes],
  ["a readied attack's release", "releaseReadiedAttack", readiedAttackTriggers],
] as const;

test.each(WINDOWS)(
  "the checkpoint of %s holds each attack of the active form",
  (_window, command, opens) => {
    const state = wolfDruidTurn();
    const attacks = attackActionOptionsForActor(state, fighterId);
    // The Bite with rolled and with printed damage, and the Unarmed Strike.
    expect(attacks).toHaveLength(3);
    for (const attack of attacks) {
      const envelope = encoded(opens(state, attack));
      expect(envelope.frontier).toMatchObject({
        kind: "interruptDecision",
        choices: [{ subject: { command, procedureRef: attack.procedureRef } }],
      });
      expect(isAccepted(envelope)).toBe(true);
    }
  },
);

describe("a checkpoint is refused when it names", () => {
  const state = wolfDruidTurn();
  const [bite] = attackActionOptionsForActor(state, fighterId);
  const [scimitar] = attackActionOptionsForActor(state, goblinId);
  if (bite === undefined || scimitar === undefined) {
    throw new Error("Expected the Wolf's Bite and the Goblin's attack.");
  }
  const druid = encoded(state).checkpoint.combatants.find(
    ({ combatantId }) => combatantId === fighterId,
  );
  if (druid?.origin.kind !== "character") throw new Error("Expected a Druid.");
  const [feature] = druid.origin.execution.procedureBindings;
  if (feature === undefined) throw new Error("Expected the Druid's feature.");
  const notAttacksOfTheDruid = [
    ["the Goblin's attack", scimitar.procedureRef],
    ["a feature of the Druid", feature.procedureRef],
  ] as const;

  test.each(notAttacksOfTheDruid)(
    "%s as a readied attack",
    (_name, procedureRef) => {
      const envelope = encoded(readiedAttackTriggers(state, bite));
      const { readiedResponses } = envelope.checkpoint;
      expect(
        isAccepted({
          ...envelope,
          checkpoint: {
            ...envelope.checkpoint,
            readiedResponses: {
              ...readiedResponses,
              actionsOrMovements: readiedResponses.actionsOrMovements.map(
                (readied) => ({
                  ...readied,
                  response: { kind: "attack", procedureRef },
                }),
              ),
            },
          },
          frontier: { kind: "acts", acts: [] },
        }),
      ).toBe(false);
    },
  );

  /** The Opportunity Attack's window, with its choice changed. */
  const opportunityWith = (change: object, trigger = "opportunityAttack") => {
    const { checkpoint, frontier } = encoded(goblinProvokes(state, bite));
    if (frontier.kind !== "interruptDecision") throw new Error("No window.");
    return {
      checkpoint,
      frontier: {
        ...frontier,
        trigger,
        decisionHole: { ...frontier.decisionHole, trigger },
        choices: frontier.choices.map((choice) =>
          choice.kind === "nestedProcedure"
            ? { ...choice, subject: { ...choice.subject, ...change } }
            : choice,
        ),
      },
    };
  };

  test.each(notAttacksOfTheDruid)(
    "%s as an Opportunity Attack",
    (_name, procedureRef) => {
      expect(isAccepted(opportunityWith({}))).toBe(true);
      expect(isAccepted(opportunityWith({ procedureRef }))).toBe(false);
    },
  );

  // classes.md:365 (Retaliation): "using a weapon or an Unarmed Strike".
  test("the form's Bite as a Retaliation", () => {
    expect(
      isAccepted(
        opportunityWith({ command: "retaliationAttack" }, "afterDamage"),
      ),
    ).toBe(false);
  });
});
