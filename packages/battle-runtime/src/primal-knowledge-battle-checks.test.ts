// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-BARBARIAN-PRIMAL-KNOWLEDGE barbarian_primal_knowledge
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ability-check-ability-substitution
// RAW: .references/srd-5.2.1/classes.md, "Level 3: Primal Knowledge": "while
// your Rage is active, you can channel primal power when you attempt certain
// tasks; whenever you make an ability check using one of the following skills,
// you can make it as a Strength check even if it normally uses a different
// ability: Acrobatics, Intimidation, Perception, Stealth, or Survival."
// "Rage": "You have Advantage on Strength checks and Strength saving throws."
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { DieRollResult, difficultyClass } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  abilityCheckFill,
  battleProcedureExecutionRefForTest,
  findAct,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  snapshotBattle,
  targetFill,
  wizardId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  BattleSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
import { skillCheck } from "./battle-reducer/hole-helpers.ts";
import { at as sightAt, LIT } from "./creature-sight-cases.test-support.ts";
import {
  battleD20TestCircumstanceRequests,
  battleHolesWithTableD20TestCircumstances,
  d20TestResolutionId,
} from "./d20-test-circumstance.ts";
import { fear, frightenedOf } from "./frightened.test-support.ts";
import { barbarianBattle } from "./primal-knowledge.test-support.ts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import type { EscapeGrappleSkill } from "./battle-subjects.ts";
import {
  barbarianId,
  endTurns,
  grappled,
  raging,
} from "./rage-strength-advantage.test-support.ts";

const hide: BattleSubject = {
  tag: "action",
  actorId: barbarianId,
  action: "hide",
};

function hideCheck(session: BattleRuntimeSession) {
  return requireHole(
    resolveBattleSubject({ state: session.state, subject: hide, fills: [] }),
    "abilityCheck",
  );
}

function grappleEscape(
  session: BattleRuntimeSession,
  skill: EscapeGrappleSkill,
) {
  const [hole] = findAct(session.state, {
    tag: "action",
    actorId: barbarianId,
    action: "escapeGrapple",
    skill,
  }).initialHoles;
  if (hole?.kind !== "grappleOutcome" || hole.mode !== "escapeCheck") {
    throw new Error("Expected the check that escapes the Grapple.");
  }
  return hole;
}

const strengthWithAdvantage = [{ ability: "str", rollMode: "advantage" }];

describe("Primal Knowledge: Strength for listed skills while Rage is active", () => {
  test("Hide's Dexterity (Stealth) check offers Strength with Rage's Advantage", () => {
    const check = hideCheck(raging(barbarianBattle()));
    expect(check).toMatchObject({
      ability: "dex",
      skill: "stealth",
      abilitySubstitutions: strengthWithAdvantage,
    });
    expect(check).not.toHaveProperty("rollMode");
  });

  test("Search's Wisdom (Perception) check offers it too", () => {
    const session = raging(barbarianBattle());
    const goblin = session.state.combatants.get(goblinId);
    if (goblin === undefined) throw new Error("Goblin is in the battle.");
    const goblinHidden: BattleState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(goblinId, {
        ...goblin,
        hidden: { discoveryDc: difficultyClass(12) },
      }),
    };
    const search: BattleSubject = {
      tag: "action",
      actorId: barbarianId,
      action: "search",
    };
    const target = targetFill(
      requireHole(
        resolveBattleSubject({
          state: goblinHidden,
          subject: search,
          fills: [],
        }),
        "targetChoice",
      ),
      goblinId,
    );
    expect(
      requireHole(
        resolveBattleSubject({
          state: goblinHidden,
          subject: search,
          fills: [target],
        }),
        "abilityCheck",
      ),
    ).toMatchObject({
      ability: "wis",
      skill: "perception",
      abilitySubstitutions: strengthWithAdvantage,
    });
  });

  test("escaping a Grapple with Acrobatics offers it, and Athletics needs no offer", () => {
    const session = grappled(
      endTurns(raging(barbarianBattle()), barbarianId, wizardId),
    );
    expect(grappleEscape(session, "acrobatics")).toMatchObject({
      abilitySubstitutions: strengthWithAdvantage,
    });
    expect(grappleEscape(session, "athletics")).not.toHaveProperty(
      "abilitySubstitutions",
    );
  });

  test("a Poisoned Barbarian's reroll is taken at the roll mode of the ability it rolled", () => {
    // Dexterity: Poisoned's Disadvantage. Strength: Rage's Advantage cancels it.
    const session = raging(barbarianBattle({ conditions: ["poisoned"] }));
    const check = hideCheck(session);
    expect(check).toMatchObject({
      rollMode: "disadvantage",
      abilitySubstitutions: [{ ability: "str", rollMode: "normal" }],
    });
    const rolledOnceAndRerolled = resolveBattleSubject({
      state: session.state,
      subject: hide,
      fills: [
        abilityCheckFill(check, {
          total: 6,
          naturalD20: 3,
          d20TestRerolls: [
            {
              kind: "reroll",
              effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
              replacement: {
                total: 18,
                d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
              },
            },
          ],
        }),
      ],
    });
    expect(rolledOnceAndRerolled.tag).toBe("resolved");
    expect(
      requireResolved(rolledOnceAndRerolled).state.combatants.get(barbarianId)
        ?.hidden,
    ).toEqual({ discoveryDc: difficultyClass(18) });

    const withDisadvantage = {
      tag: "multiple",
      first: DieRollResult(3),
      second: DieRollResult(9),
      rollMode: "disadvantage",
    } as const;
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: hide,
        fills: [
          abilityCheckFill(check, {
            total: 6,
            d20TestRoll: withDisadvantage,
            d20TestRerolls: [
              {
                kind: "reroll",
                effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                replacement: {
                  total: 18,
                  d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
                },
              },
            ],
          }),
        ],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("nothing is offered without Rage, without the feature, or for other checks", () => {
    expect(hideCheck(barbarianBattle())).not.toHaveProperty(
      "abilitySubstitutions",
    );
    expect(
      hideCheck(raging(barbarianBattle({ primalKnowledge: false, level: 2 }))),
    ).not.toHaveProperty("abilitySubstitutions");
    const afterRage = endTurns(
      raging(barbarianBattle()),
      barbarianId,
      wizardId,
      goblinId,
      barbarianId,
      wizardId,
      goblinId,
    );
    expect(hideCheck(afterRage)).not.toHaveProperty("abilitySubstitutions");
  });

  test("a check with another skill, or with Strength already, offers nothing", () => {
    const { state } = raging(barbarianBattle());
    const check = (
      skill: "medicine" | "perception",
      ability: "str" | "wis" = "wis",
    ) =>
      skillCheck(
        state,
        barbarianId,
        { ability, skill },
        {
          holeId: holeId("skill-check"),
          holeInstanceKey: holeInstanceKey("skill-check"),
          label: "Skill check (DC 12)",
          dc: difficultyClass(12),
        },
      ).hole;
    expect(check("perception")).toMatchObject({
      abilitySubstitutions: strengthWithAdvantage,
    });
    expect(check("medicine")).not.toHaveProperty("abilitySubstitutions");
    expect(check("perception", "str")).not.toHaveProperty(
      "abilitySubstitutions",
    );
  });

  // SRD 5.2.1 rules-glossary.md, "Frightened": "You have Disadvantage on
  // ability checks and attack rolls while the source of fear is within line of
  // sight." Rage's Advantage on the Strength check cancels it.
  test("a Frightened Barbarian's Hide and escape list Strength with neither Advantage nor Disadvantage", () => {
    const escape: BattleSubject = {
      tag: "action",
      actorId: barbarianId,
      action: "escapeGrapple",
      skill: "acrobatics",
    };
    const asked = (
      session: BattleRuntimeSession,
      subject: BattleSubject,
      hasSightLine = true,
    ) => {
      const { state } = frightenedOf(session, barbarianId, goblinId);
      const sight = requireHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "frightenedSourceSight",
      );
      const seen: BattleFill = {
        kind: "frightenedSourceSight",
        holeId: sight.holeId,
        value: {
          sourceFacts: [
            fear(barbarianId, goblinId, sightAt(30, { ...LIT, hasSightLine })),
          ],
        },
      };
      return {
        state,
        seen,
        result: resolveBattleSubject({ state, subject, fills: [seen] }),
      };
    };
    const cancelled = {
      rollMode: "disadvantage",
      abilitySubstitutions: [{ ability: "str", rollMode: "normal" }],
    };
    const held = grappled(
      endTurns(raging(barbarianBattle()), barbarianId, wizardId),
    );
    expect(
      requireHole(asked(held, escape).result, "grappleOutcome"),
    ).toMatchObject(cancelled);
    const unseen = requireHole(
      asked(raging(barbarianBattle()), hide, false).result,
      "abilityCheck",
    );
    expect(unseen).toMatchObject({
      abilitySubstitutions: strengthWithAdvantage,
    });
    expect(unseen).not.toHaveProperty("rollMode");
    const { state, seen, result } = asked(raging(barbarianBattle()), hide);
    const check = requireHole(result, "abilityCheck");
    expect(check).toMatchObject(cancelled);
    // One d20 with Strength, and Heroic Inspiration's one-die reroll of it.
    expect(
      resolveBattleSubject({
        state,
        subject: hide,
        fills: [
          seen,
          abilityCheckFill(check, {
            total: 6,
            naturalD20: 3,
            d20TestRerolls: [
              {
                kind: "reroll",
                effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                replacement: {
                  total: 18,
                  d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
                },
              },
            ],
          }),
        ],
      }).tag,
    ).toBe("resolved");
  });

  test("the table's Advantage or Disadvantage on the check reaches Strength too", () => {
    const hole = hideCheck(raging(barbarianBattle()));
    const requests = battleD20TestCircumstanceRequests({
      resolutionId: d20TestResolutionId("primal-knowledge-table"),
      holes: [hole],
      resolvedFills: [],
    });
    const [request] = requests;
    if (request === undefined) throw new Error("Expected the check's request.");
    const [ruled] = battleHolesWithTableD20TestCircumstances({
      holes: [hole],
      requests,
      admitted: new Map([
        [
          request.requestRef,
          {
            requestRef: request.requestRef,
            testKind: "abilityCheck" as const,
            source: "disadvantage" as const,
          },
        ],
      ]),
    });
    expect(ruled).toMatchObject({
      rollMode: "disadvantage",
      abilitySubstitutions: [{ ability: "str", rollMode: "normal" }],
    });
  });

  test("a saved question that offers an ability from an unknown feature is refused", () => {
    const decodes = (
      session: BattleRuntimeSession,
      subject: BattleSubject,
      hole: BattleHole,
    ) =>
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
          checkpoint: Schema.encodeSync(BattleSnapshotSchema)(
            snapshotBattle(session.state),
          ),
          frontier: {
            kind: "holes",
            replaySubject: subject,
            holes: [hole],
            pendingProcedure: { kind: "subjectResolution" },
            continuation: { kind: "ordinaryReplay" },
          },
        }),
      );
    const unknownFeature = {
      ability: "str",
      rollMode: "advantage",
      sourceProcedureRef: battleProcedureExecutionRefForTest("unknown-feature"),
    } as const;
    const free = raging(barbarianBattle());
    const held = grappled(
      endTurns(raging(barbarianBattle()), barbarianId, wizardId),
    );
    const hideHole = hideCheck(free);
    const escapeHole = grappleEscape(held, "acrobatics");
    const escape: BattleSubject = {
      tag: "action",
      actorId: barbarianId,
      action: "escapeGrapple",
      skill: "acrobatics",
    };
    expect(decodes(free, hide, hideHole)).toBe(true);
    expect(decodes(held, escape, escapeHole)).toBe(true);
    expect(
      decodes(free, hide, {
        ...hideHole,
        abilitySubstitutions: [unknownFeature],
      }),
    ).toBe(false);
    expect(
      decodes(held, escape, {
        ...escapeHole,
        abilitySubstitutions: [unknownFeature],
      }),
    ).toBe(false);
  });
});
