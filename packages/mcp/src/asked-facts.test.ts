// The harness of the plays through the MCP tools fails a play that says what
// nobody asked, because the next author copies it (CONTRIBUTING.md, "When A
// Capability Is Ready").
import { describe, expect, it } from "vitest";
import {
  type Answer,
  type Json,
  PreparedAnswers,
  ifAsked,
  volunteering,
} from "./damage-reaction-prepared-answers.test-support.ts";

const CLEAVE: Json = {
  kind: "targetChoice",
  holeId: "cleave",
  label: "Cleave second target",
};
const ATTACK: Json = {
  kind: "targetChoice",
  holeId: "attack",
  label: "Attack target",
  attack: { targetConstraint: { kind: "meleeReach" } },
};
const WALK: Json = {
  kind: "movement",
  holeId: "walk",
  label: "Movement",
  opportunityAttackReactors: [
    { reactorId: "ogre", reachesFeet: [5], factRequests: [{ field: "cover" }] },
  ],
  factRequests: [],
};

/** An answer whose facts are only their kinds. */
const says =
  (...kinds: readonly string[]): Answer =>
  () => ({ value: "ogre", spatialFacts: kinds.map((kind) => ({ kind })) });

const walks =
  (threat: Json, value: Json = {}): Answer =>
  () => ({ value: { ...value, provokedOpportunityAttacks: [threat] } });

const answering = (hole: Json, answer: Answer) => () =>
  new PreparedAnswers([answer]).to([hole]);

describe("a play's answer", () => {
  it("says the facts that its question names", () => {
    expect(answering(ATTACK, says("attackTargetDistance"))).not.toThrow();
    const asksForAlly = {
      ...ATTACK,
      attack: {
        targetConstraint: { kind: "meleeReach" },
        factRequests: [{ kind: "attackerAllyWithin5FeetOfTarget" }],
      },
    };
    expect(
      answering(asksForAlly, says("attackerAllyWithin5FeetOfTarget")),
    ).not.toThrow();
  });

  it("fails with a fact that its question doesn't name", () => {
    expect(answering(ATTACK, says("attackerAllyWithin5FeetOfTarget"))).toThrow(
      "Attack target doesn't ask for attackerAllyWithin5FeetOfTarget",
    );
  });

  it("may volunteer only the fact that it declares", () => {
    const answer = says("spellTarget", "legalLanding");
    expect(answering(ATTACK, volunteering("spellTarget", answer))).toThrow(
      "doesn't ask for legalLanding",
    );
  });

  it("says the fact of a known gap at the question with the gap, and at no other", () => {
    const placed = says("cleaveSecondTargetWithin5FeetOfFirstTarget");
    expect(answering(CLEAVE, placed)).not.toThrow();
    expect(answering(ATTACK, placed)).toThrow("doesn't ask for");
  });

  it("fails with a known gap whose question names the fact now", () => {
    const repaired = {
      ...CLEAVE,
      targetSpatialFactRequest: {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
      },
    };
    expect(
      answering(repaired, says("cleaveSecondTargetWithin5FeetOfFirstTarget")),
    ).toThrow("take it off the known gaps");
  });

  it("reports the reach that a walk leaves with the fields that its question names, and no attack", () => {
    const threat = { reactorId: "ogre", distanceFeet: 5, cover: "half" };
    expect(answering(WALK, walks(threat))).not.toThrow();
    const unopposed = { ...WALK, opportunityAttackReactors: [] };
    expect(answering(unopposed, walks(threat))).toThrow(
      "doesn't ask for opportunityAttack.reactorId",
    );
    expect(
      answering(WALK, walks({ ...threat, procedureRef: "greatclub" })),
    ).toThrow("doesn't ask for opportunityAttack.procedureRef");
    expect(answering(WALK, walks({ ...threat, moverSightFacts: {} }))).toThrow(
      "doesn't ask for opportunityAttack.moverSightFacts",
    );
    const crossing = walks(threat, { areaDifficultTerrain: {} });
    expect(answering(WALK, crossing)).toThrow(
      "doesn't ask for areaDifficultTerrain",
    );
    const beset = { ...WALK, factRequests: [{ kind: "areaDifficultTerrain" }] };
    expect(answering(beset, crossing)).not.toThrow();
  });

  it("fails when no question asked for it, unless it needn't come", () => {
    const answer = says();
    expect(() => new PreparedAnswers([answer]).expectAllAsked()).toThrow(
      "Nobody asked for answer 1 of 1",
    );
    expect(() =>
      new PreparedAnswers([ifAsked(answer)]).expectAllAsked(),
    ).not.toThrow();
  });
});
