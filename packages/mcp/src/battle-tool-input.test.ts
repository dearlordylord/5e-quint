import {
  battleAttackExecutionScopeRef,
  battleAttackProcedureExecutionRef,
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  combatantId,
} from "@dnd/battle-runtime";
import { NonNegativeInteger } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { attackTargetDistanceMessageForSelection } from "./attack-target-distance-message.ts";
import { battleToolNames, decodeBattleToolCall } from "./battle-tool-input.ts";

const actorId = combatantId("falling-mitigation-reactor");
const fallingCreatureId = combatantId("falling-creature");
const sourceProcedureRef = battleProcedureExecutionRef(
  battleCharacterExecutionScopeRef(
    battleId("battle:falling-mitigation-tool-input"),
    actorId,
    battleExecutionScopeOrdinal(0),
  ),
  NonNegativeInteger(0),
);
const creatureFallsSubject = {
  tag: "runtimeCommand",
  actorId,
  command: "creatureFalls",
  fallingCreatureId,
} as const;

describe("battle tool input", () => {
  test("identifies the Character attack target branch after canonical subject decoding", () => {
    const attackProcedureRef = battleAttackProcedureExecutionRef(
      battleAttackExecutionScopeRef(
        battleId("battle:character-target-guidance"),
        actorId,
        battleExecutionScopeOrdinal(0),
      ),
      NonNegativeInteger(0),
    );
    const decoded = decodeBattleToolCall({
      name: battleToolNames.fillBattleHole,
      args: {
        subject: {
          tag: "action",
          actorId,
          action: "attack",
          procedureRef: attackProcedureRef,
          attackAbility: "str",
          attackDamageType: "slashing",
        },
        fill: {
          kind: "targetChoice",
          holeId: "battle:attack:target",
          value: fallingCreatureId,
          spatialFacts: [
            {
              kind: "attackTargetDistance",
              actorId,
              targetId: fallingCreatureId,
              procedureRef: attackProcedureRef,
              statBlockDamageSelection: [],
              distanceFeet: 5,
            },
          ],
        },
      },
    });

    expect(Result.isFailure(decoded)).toBe(true);
    if (Result.isSuccess(decoded)) return;
    expect(JSON.parse(decoded.failure.content[0].text)).toMatchObject({
      details: {
        code: "INVALID_ARGUMENTS",
        message: expect.stringMatching(
          /Character.*attackAbility.*attackDamageType.*omit statBlockDamageSelection/,
        ),
      },
    });
  });

  test("decodes a visible falling creature within range trigger witness", () => {
    const decoded = decodeBattleToolCall({
      name: battleToolNames.resolveBattleAct,
      args: {
        subject: creatureFallsSubject,
        reactionSpellTargetFacts: [
          {
            kind: "fallingCreatureMitigationTrigger",
            reactorId: actorId,
            sourceProcedureRef,
            witness: {
              kind: "visibleCreatureFalls",
              fallingCreatureId,
              distanceFeet: 60,
            },
          },
        ],
      },
    });

    expect(Result.isSuccess(decoded)).toBe(true);
    if (Result.isFailure(decoded)) return;
    expect(decoded.success.args).toMatchObject({
      subject: creatureFallsSubject,
      reactionSpellTargetFacts: [
        {
          kind: "fallingCreatureMitigationTrigger",
          reactorId: actorId,
          sourceProcedureRef,
          witness: {
            kind: "visibleCreatureFalls",
            fallingCreatureId,
            distanceFeet: 60,
          },
        },
      ],
    });
  });

  test("decodes the reactor falling without an inapplicable range witness", () => {
    const decoded = decodeBattleToolCall({
      name: battleToolNames.resolveBattleAct,
      args: {
        subject: { ...creatureFallsSubject, fallingCreatureId: actorId },
        reactionSpellTargetFacts: [
          {
            kind: "fallingCreatureMitigationTrigger",
            reactorId: actorId,
            sourceProcedureRef,
            witness: { kind: "reactorFalls" },
          },
        ],
      },
    });

    expect(Result.isSuccess(decoded)).toBe(true);
  });

  test("rejects an unrelated spatial-fact kind for creature-falls input", () => {
    const decoded = decodeBattleToolCall({
      name: battleToolNames.resolveBattleAct,
      args: {
        subject: creatureFallsSubject,
        reactionSpellTargetFacts: [
          {
            kind: "damageSourceWithinReactionRange",
            reactorId: actorId,
            damageSourceId: fallingCreatureId,
            sourceProcedureRef,
            rangeFeet: 60,
            reactorCanSeeSource: true,
          },
        ],
      },
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });

  test("rejects a falling creature fact without a self-or-visibility witness", () => {
    const decoded = decodeBattleToolCall({
      name: battleToolNames.resolveBattleAct,
      args: {
        subject: creatureFallsSubject,
        reactionSpellTargetFacts: [
          {
            kind: "fallingCreatureMitigationTrigger",
            reactorId: actorId,
            fallingCreatureId,
            sourceProcedureRef,
            rangeFeet: 60,
          },
        ],
      },
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });

  test("keeps branch guidance undefined for non-record and non-attack inputs", () => {
    expect(
      decodeBattleToolCall({
        name: battleToolNames.fillBattleHole,
        args: null,
      }),
    ).toEqual(expect.objectContaining({ _tag: "Failure" }));

    const decoded = decodeBattleToolCall({
      name: battleToolNames.fillBattleHole,
      args: {
        subject: creatureFallsSubject,
        fill: {
          kind: "targetChoice",
          holeId: "battle:non-attack-target",
          value: fallingCreatureId,
          spatialFacts: [{ kind: "attackTargetDistance" }],
        },
      },
    });
    expect(Result.isFailure(decoded)).toBe(true);

    // Deliberately incomplete synthetic selection exercises the defensive
    // undefined branch without weakening the production selection type.
    expect(attackTargetDistanceMessageForSelection({} as never)).toBe(
      undefined,
    );
  });

  test("preserves schema failures for malformed attack distance fills", () => {
    const attackProcedureRef = battleAttackProcedureExecutionRef(
      battleAttackExecutionScopeRef(
        battleId("battle:malformed-attack-distance-fill"),
        actorId,
        battleExecutionScopeOrdinal(0),
      ),
      NonNegativeInteger(0),
    );
    const subject = {
      tag: "action",
      actorId,
      action: "attack",
      procedureRef: attackProcedureRef,
      attackAbility: "str",
      attackDamageType: "slashing",
    } as const;

    const wrongKind = decodeBattleToolCall({
      name: battleToolNames.fillBattleHole,
      args: {
        subject,
        fill: { kind: "other" },
      },
    });
    expect(Result.isFailure(wrongKind)).toBe(true);

    const missingSpatialFacts = decodeBattleToolCall({
      name: battleToolNames.fillBattleHole,
      args: {
        subject,
        fill: { kind: "targetChoice", spatialFacts: null },
      },
    });
    expect(Result.isFailure(missingSpatialFacts)).toBe(true);
  });

  test("identifies the Stat Block attack target branch", () => {
    // The helper is called only after the canonical subject schema has
    // established this selection shape; this minimal synthetic value reaches
    // its branch-specific guidance without duplicating the full damage codec.
    expect(
      attackTargetDistanceMessageForSelection({
        statBlockDamageSelection: [],
      } as never),
    ).toMatch(/Stat Block.*statBlockDamageSelection.*attackAbility/);
  });
});
