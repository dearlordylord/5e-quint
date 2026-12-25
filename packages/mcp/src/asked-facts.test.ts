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
import { expectOnlyNamedFacts } from "./facts-a-question-names.test-support.ts";

/** A question that doesn't name the fact it needs, and the entry for its gap. */
const FORGETFUL: Json = {
  kind: "targetChoice",
  holeId: "second",
  label: "Second target",
};
const GAP = {
  fact: "secondTargetWithinReach",
  question: "Second target",
  why: "The target is refused without it.",
};
const ATTACK: Json = {
  kind: "targetChoice",
  holeId: "attack",
  label: "Attack target",
  attack: { targetConstraint: { kind: "meleeReach" } },
};
const WALK_REACTORS = [
  { reactorId: "ogre", reachesFeet: [5], factRequests: [{ field: "cover" }] },
];
const WALK: Json = {
  kind: "movement",
  holeId: "walk",
  label: "Movement",
  opportunityAttackReactors: WALK_REACTORS,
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

  it("volunteers a fact that it says and that its question doesn't name", () => {
    const answer = says("attackTargetDistance");
    expect(
      answering(ATTACK, volunteering("attackTargetDistance", answer)),
    ).toThrow("it is no exception any more");
    expect(answering(ATTACK, volunteering("spellTarget", answer))).toThrow(
      "doesn't volunteer spellTarget",
    );
  });

  it("says of a target only the fields that its question names", () => {
    const place = { distanceFeet: 5, cover: "half", attackerCover: "none" };
    const at =
      (kind: string, fields: Json): Answer =>
      () => ({
        value: "ogre",
        // refused-fact: the check refuses it where the question doesn't ask.
        spatialFacts: [{ kind, ...fields }],
      });
    const spell = {
      kind: "targetChoice",
      holeId: "spell",
      label: "Spell target",
      spellTargetSpatialFactRequest: {},
    };
    const hits = (hole: Json, said: Json) =>
      answering(hole, at("spellTarget", said));
    for (const [field, value] of Object.entries(place)) {
      expect(hits(spell, { [field]: value })).toThrow(
        `doesn't ask for spellTarget.${field}`,
      );
      const asked = {
        ...spell,
        spellAttackFactRequests: [{ kind: "spellTarget", field }],
      };
      expect(hits(asked, { [field]: value })).not.toThrow();
    }
    const exact = {
      ...spell,
      spellTargetSpatialFactRequest: { requiresExactDistance: true },
    };
    expect(hits(exact, { distanceFeet: 5 })).not.toThrow();
    const release = {
      ...spell,
      spellTargetSpatialFactRequest: { endsReactionIfImpossible: true },
    };
    expect(hits(release, { distanceFeet: 5, cover: "total" })).not.toThrow();

    const behindWall = at("attackTargetDistance", {
      projectileDeflectedBy: "wall",
    });
    expect(answering(ATTACK, behindWall)).toThrow(
      "doesn't ask for attackTargetDistance.projectileDeflectedBy",
    );
    const walled = {
      ...ATTACK,
      attack: {
        targetConstraint: { kind: "rangedRange" },
        projectileDeflectingEffectRefs: ["wall"],
      },
    };
    expect(answering(walled, behindWall)).not.toThrow();
  });

  it("says the caster's view of a point only where that gap is known", () => {
    const answer: Answer = () => ({ value: { casterSightFacts: {} } });
    const area = { kind: "spellAreaChoice", holeId: "area" };
    expect(answering({ ...area, label: "Spell area" }, answer)).not.toThrow();
    expect(answering({ ...area, label: "Area save" }, answer)).toThrow(
      "doesn't ask for casterSightFacts",
    );
  });

  it("says the fact of a known gap at the question with the gap, and at no other", () => {
    const fill = says(GAP.fact)(FORGETFUL) ?? {};
    const saidTo = (hole: Json) => () =>
      expectOnlyNamedFacts(hole, fill, undefined, [GAP]);
    expect(saidTo(FORGETFUL)).not.toThrow();
    expect(saidTo(ATTACK)).toThrow("doesn't ask for");
    expect(
      saidTo({ ...FORGETFUL, targetSpatialFactRequest: { kind: GAP.fact } }),
    ).toThrow("it is no exception any more");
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

  it("reports of each creature only the fields that its own entry names", () => {
    const seen = { distanceFeet: 5, moverSightFacts: {} };
    const besideTroll = {
      ...WALK,
      opportunityAttackReactors: [
        ...WALK_REACTORS,
        {
          reactorId: "troll",
          reachesFeet: [5],
          factRequests: [{ field: "cover" }, { field: "moverSightFacts" }],
        },
      ],
    };
    expect(
      answering(besideTroll, walks({ reactorId: "troll", ...seen })),
    ).not.toThrow();
    expect(
      answering(besideTroll, walks({ reactorId: "ogre", ...seen })),
    ).toThrow("doesn't ask for opportunityAttack.moverSightFacts");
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
