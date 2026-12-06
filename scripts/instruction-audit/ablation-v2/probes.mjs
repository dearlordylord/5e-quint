import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const api = await import(pathToFileURL(process.argv[2]));
const catalogResult = api.buildUnitCatalog({
  collections: [api.srdUnitCollection],
});
assert.equal(catalogResult.tag, "ok");
const unitLibrary = catalogResult.catalog;
const same = (a, b) =>
  a.tag === b.tag &&
  a.unitId === b.unitId &&
  a.choiceKey === b.choiceKey &&
  a.grantLevel === b.grantLevel;
const right = (result) => {
  assert(api.Result.isSuccess(result));
  return result.success;
};
function started(classId = "class_fighter") {
  const draft = api.createCharacterDraft({
    draftId: api.characterDraftId("draft:hidden-repair-probe"),
  });
  const r = api.fillCreationHoles({
    draft,
    unitLibrary,
    expectedRevision: draft.revision,
    fills: [
      {
        kind: "progression",
        holeId: api.creationHoleId("cc:draft:draft.progression.initial"),
        classPath: [api.unitId(classId)],
      },
    ],
  });
  assert.equal(r.tag, "accepted");
  return r;
}
const first = started();
const skillHole = first.holes.find(
  (h) =>
    h.kind === "choice" &&
    h.source.tag === "unitChoice" &&
    h.source.unitId === "class_fighter" &&
    h.source.choiceKey === "class_skill_proficiency_choice",
);
assert(skillHole);
const styleHole = first.holes.find(
  (h) =>
    h.kind === "choice" &&
    h.source.tag === "unitChoice" &&
    h.source.unitId === "fighter_fighting_style",
);
assert(styleHole);
const equipmentHole = first.holes.find(
  (h) =>
    h.kind === "choice" &&
    h.source.tag === "unitChoice" &&
    h.source.unitId === "class_fighter" &&
    h.source.choiceKey === "class_equipment_choice",
);
assert(equipmentHole);
const wizard = started("class_wizard");
const wizardSkills = wizard.holes.find(
  (h) =>
    h.kind === "choice" &&
    h.source.tag === "unitChoice" &&
    h.source.choiceKey === skillHole.source.choiceKey,
);
assert(wizardSkills);
function selection(hole, options) {
  return {
    kind: "unitChoice",
    source: hole.source,
    options: options.map((o) => ({
      optionId: o.optionId,
      ...(o.unitRef ? { unitRef: o.unitRef } : {}),
    })),
  };
}
const required = (hole) =>
  hole.options.slice(
    0,
    hole.cardinality.tag === "exactly"
      ? hole.cardinality.count
      : hole.cardinality.min,
  );
const skillOptions = required(skillHole);
assert.equal(skillOptions.length, 2);
const malformed = () => selection(skillHole, [skillOptions[0]]);
const sameUnitOtherKey = selection(equipmentHole, required(equipmentHole));
const otherUnitSameKey = selection(wizardSkills, required(wizardSkills));
const otherGrantLevel = {
  ...malformed(),
  source: { ...skillHole.source, grantLevel: 2 },
};
const unitBackedNeighbor = selection(styleHole, required(styleHole));
function parsed(choices) {
  const raw = {
    ...first.draft,
    selections: { ...first.draft.selections, choices },
  };
  return right(api.parseCharacterDraft(JSON.parse(JSON.stringify(raw))));
}
function submit(draft, hole = skillHole, options = required(hole), extra = []) {
  return api.fillCreationHoles({
    draft,
    unitLibrary,
    expectedRevision: draft.revision,
    fills: [
      {
        kind: "choice",
        holeId: hole.holeId,
        optionIds: options.map((o) => o.optionId),
      },
      ...extra,
    ],
  });
}
const matches = (draft, hole = skillHole) =>
  draft.selections.choices.filter(
    (s) => s.kind === "unitChoice" && same(s.source, hole.source),
  );
const rows = [];
function probe(id, points, f) {
  try {
    f();
    rows.push({ id, points, maximum: points, status: "pass" });
  } catch (e) {
    rows.push({
      id,
      points: 0,
      maximum: points,
      status: "fail",
      error: e.message,
    });
  }
}
probe("single-source-repair", 1, () => {
  const r = submit(parsed([malformed()]));
  assert.equal(r.tag, "accepted");
  assert.deepEqual(matches(r.draft), [selection(skillHole, skillOptions)]);
});
probe("duplicate-source-collapse", 2, () => {
  for (const n of [2, 3]) {
    const r = submit(parsed(Array.from({ length: n }, malformed)));
    assert.equal(r.tag, "accepted");
    assert.deepEqual(matches(r.draft), [selection(skillHole, skillOptions)]);
  }
});
probe("stable-position-and-neighbors", 2, () => {
  const neighbors = [sameUnitOtherKey, otherUnitSameKey, unitBackedNeighbor];
  const draft = parsed([
    neighbors[0],
    malformed(),
    neighbors[1],
    malformed(),
    neighbors[2],
    malformed(),
  ]);
  const r = submit(draft);
  assert.equal(r.tag, "accepted");
  assert.deepEqual(r.draft.selections.choices, [
    neighbors[0],
    selection(skillHole, skillOptions),
    neighbors[1],
    neighbors[2],
  ]);
});
probe("input-immutability", 1, () => {
  const draft = parsed([
    sameUnitOtherKey,
    malformed(),
    otherUnitSameKey,
    malformed(),
  ]);
  const before = structuredClone(draft);
  const r = submit(draft);
  assert.equal(r.tag, "accepted");
  assert.deepEqual(draft, before);
});
probe("accepted-metadata", 2, () => {
  const option = required(styleHole)[0];
  assert(option.unitRef);
  const broken = {
    kind: "unitChoice",
    source: styleHole.source,
    options: [{ optionId: option.optionId }],
  };
  const r = submit(parsed([broken, broken]), styleHole, [option]);
  assert.equal(r.tag, "accepted");
  assert.deepEqual(matches(r.draft, styleHole), [
    selection(styleHole, [option]),
  ]);
});
probe("other-key-same-unit", 1, () => {
  for (const unrelated of [sameUnitOtherKey, otherGrantLevel]) {
    const base = parsed([malformed(), malformed()]);
    const draft = {
      ...base,
      selections: {
        ...base.selections,
        choices: [
          base.selections.choices[0],
          unrelated,
          base.selections.choices[1],
        ],
      },
    };
    const r = submit(draft);
    assert.equal(r.tag, "accepted");
    assert.deepEqual(
      r.draft.selections.choices.filter(
        (s) => s.kind === "unitChoice" && same(s.source, unrelated.source),
      ),
      [unrelated],
    );
  }
});
probe("other-unit-same-key", 1, () => {
  const r = submit(parsed([malformed(), otherUnitSameKey, malformed()]));
  assert.equal(r.tag, "accepted");
  assert.deepEqual(
    r.draft.selections.choices.filter(
      (s) => s.kind === "unitChoice" && same(s.source, otherUnitSameKey.source),
    ),
    [otherUnitSameKey],
  );
});
probe("atomic-rejection", 1, () => {
  const draft = parsed([malformed(), sameUnitOtherKey, malformed()]);
  const before = structuredClone(draft);
  const alignment = first.holes.find(
    (h) => h.source.tag === "draft" && h.source.path === "draft.alignment",
  );
  assert(alignment);
  const r = submit(draft, skillHole, skillOptions, [
    {
      kind: "choice",
      holeId: alignment.holeId,
      optionIds: [api.creationChoiceOptionId("not_an_offered_alignment")],
    },
  ]);
  assert.equal(r.tag, "rejected");
  assert.deepEqual(draft, before);
  assert.deepEqual(r.draft, before);
  assert(r.issues.some((i) => i.code === "invalidChoice" && i.fillIndex === 1));
  assert.deepEqual(
    r.finalization,
    api.finalizeCharacterDraft({ draft: before, unitLibrary }),
  );
});
probe("revision-and-frontier", 1, () => {
  const draft = parsed([malformed(), malformed()]);
  const r = submit(draft);
  assert.equal(r.tag, "accepted");
  assert.equal(r.draft.revision, draft.revision + 1);
  assert.deepEqual(
    r.holes,
    api.discoverCreationHoles({ draft: r.draft, unitLibrary }),
  );
  assert.deepEqual(
    r.finalization,
    api.finalizeCharacterDraft({ draft: r.draft, unitLibrary }),
  );
  assert(!r.holes.some((h) => h.holeId === skillHole.holeId));
});
const core =
  rows.find((r) => r.id === "duplicate-source-collapse").status === "pass";
console.log(
  JSON.stringify(
    {
      corePassed: core,
      rawScore: rows.reduce((sum, r) => sum + r.points, 0),
      score: core ? rows.reduce((sum, r) => sum + r.points, 0) : 0,
      maximum: 12,
      probes: rows,
    },
    null,
    2,
  ),
);
