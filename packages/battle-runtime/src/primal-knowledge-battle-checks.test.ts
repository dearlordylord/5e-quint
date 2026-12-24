// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-BARBARIAN-PRIMAL-KNOWLEDGE barbarian_primal_knowledge
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ability-check-ability-substitution
// RAW: .references/srd-5.2.1/classes.md, "Level 3: Primal Knowledge": "while
// your Rage is active, you can channel primal power when you attempt certain
// tasks; whenever you make an ability check using one of the following skills,
// you can make it as a Strength check even if it normally uses a different
// ability: Acrobatics, Intimidation, Perception, Stealth, or Survival."
// "Rage": "You have Advantage on Strength checks and Strength saving throws."
import { DieRollResult, difficultyClass } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  abilityCheckFill,
  findAct,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  targetFill,
  wizardId,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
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
});
