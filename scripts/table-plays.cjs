#!/usr/bin/env node

// Which supported records the table has played itself, and which it still owes.
// The plays are written by the tests that play them, through playsGoOnRecord in
// packages/mcp/src/table-plays.test-support.ts. Nobody writes them by hand.

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const PLAYS_PATH = "plans/unit-profile-coverage/plays";
const OWED_PATH = "plans/unit-profile-coverage/plays-owed.json";
const RECORDER = "playsGoOnRecord(import.meta.filename);";
const SURFACES = ["chatgpt", "regular"];
const CLAIMED = new Set(["supported-profile", "profile-subset-supported"]);
const HOW_TO_PLAY =
  "Play it through the MCP tools on both surfaces, up to end_battle or the changed sheet, in a test that ends with playsGoOnRecord " +
  "(packages/mcp/src/table-plays.test-support.ts). An offered act names its record itself; a record without one, or a Reaction that only changes a roll or damage, needs shows, and one with several profiles " +
  "in battle needs actPlayed or profileIds. See plans/unit-profile-coverage/README.md, Played by the table. " +
  "If the table can't play it, ask before you lower its claim. " +
  "Only if your PR was open before #1358 landed, you don't have to do anything: whoever integrates it adds the play.";

// Where a profile's kind and package mislead. A Resistance on the sheet did
// nothing in battle once (#1272), so what a sheet hands to a battle has to show
// in both.
const BOTH = ["battle", "sheet"];
const PLACES_BY_PROFILE = {
  "character-creation.hit-point-maximum-projection": BOTH,
  "character-creation.saving-throw-proficiency-grant": BOTH,
  "character-sheet.armor-class-base-formula": BOTH,
  "character-sheet.fighter-heroic-warrior": ["battle"],
  "character-sheet.linked-speed-grant-projection": BOTH,
  "character-sheet.metamagic-battle-resource-bridge": ["battle"],
  "character-sheet.monk-uncanny-metabolism-initiative-recovery": ["battle"],
  "character-sheet.passive-defense-projection": BOTH,
  "magic-item.worn-ability-score": BOTH,
  "table-caller.marked-creature-defenses": ["battle"],
};

function placesOf(profile) {
  if (PLACES_BY_PROFILE[profile.id]) return PLACES_BY_PROFILE[profile.id];
  return profile.profileKind.startsWith("character-") ||
    profile.id.startsWith("table-caller.")
    ? ["sheet"]
    : ["battle"];
}

/** What a claim needs played: each of its profiles, where that one shows. */
function partsOf(claim, profilesById) {
  return claim.profileIds.flatMap((profileId) =>
    placesOf(profilesById.get(profileId)).map((place) => ({
      profileId,
      place,
    })),
  );
}

/**
 * An act names its record and not the profile, so it plays a record's only part
 * in battle. With several, a play has to say which one it shows.
 */
function isPlayed(part, parts, plays) {
  const alone = parts.filter(({ place }) => place === part.place).length === 1;
  const surfaces = new Set(
    plays
      .filter(
        ({ place, profileIds }) =>
          place === part.place &&
          (profileIds?.includes(part.profileId) ?? alone),
      )
      .flatMap((play) => play.surfaces),
  );
  return SURFACES.every((surface) => surfaces.has(surface));
}

function buildTablePlays({ unitClaims, profiles, records }) {
  const profilesById = new Map(profiles.map((row) => [row.id, row]));
  const plays = records.flatMap(({ testPath, plays }) =>
    plays.map((play) => ({ ...play, testPath })),
  );
  return unitClaims
    .filter(({ claim }) => CLAIMED.has(claim.tag))
    .map(({ unitId, claim }) => {
      const isSubset = claim.tag === "profile-subset-supported";
      const parts = partsOf(claim, profilesById);
      const own = plays.filter((play) => play.unitId === unitId);
      const missing = parts.filter((part) => !isPlayed(part, parts, own));
      return {
        unitId,
        status:
          missing.length === 0
            ? "played"
            : missing.length < parts.length
              ? "played-in-part"
              : "owed",
        isSubset,
        testPaths: [...new Set(own.map(({ testPath }) => testPath))].sort(),
        missing,
      };
    })
    .sort((left, right) => (left.unitId < right.unitId ? -1 : 1));
}

/**
 * One line for each part that is owed. A claim that covers only a subset says
 * so: while it is owed, it can't grow to the whole record without a play. Once
 * it is played, a play doesn't tell how much of the record it covered.
 */
const lineOf = ({ unitId, isSubset }, { profileId, place }) =>
  [unitId, profileId, place, ...(isSubset ? ["subset"] : [])].join(" ");
const owedLines = (rows) =>
  rows.flatMap((row) => row.missing.map((part) => lineOf(row, part)));
/** What was owed of the whole record is owed of a subset too. */
const covers = (lines, line) =>
  lines.includes(line) || lines.includes(line.replace(/ subset$/u, ""));

/** `owedBefore` is the list at the merge base, or undefined before there was one. */
function tablePlaysIssues({
  rows,
  profileIdsByUnit,
  records,
  owed,
  owedBefore,
  sourceOf,
}) {
  const missing = owedLines(rows);
  return [
    ...records.flatMap((record) =>
      recordIssues({ ...record, profileIdsByUnit, sourceOf }),
    ),
    ...missing
      .filter((line) => !owed.includes(line))
      .map(
        (line) =>
          `${line}: claimed as supported, and the table hasn't played it. ${HOW_TO_PLAY}`,
      ),
    ...owed
      .filter((line) => !missing.includes(line))
      .map(
        (line) =>
          `${line}: played, or no longer claimed. Take it off ${OWED_PATH}, or run node scripts/unit-profile-coverage-check.cjs --write.`,
      ),
    ...(owedBefore === undefined
      ? []
      : owed
          .filter((line) => !covers(owedBefore, line))
          .map(
            (line) =>
              `${line}: new on ${OWED_PATH}, which only shrinks. ${HOW_TO_PLAY}`,
          )),
  ];
}

/** A test that reaches into the store itself has to say so to the recorder. */
const isPreparedInSilence = (source) =>
  source.includes("sessionStore") && !source.includes(".prepared()");

function recordIssues({ file, testPath, plays, profileIdsByUnit, sourceOf }) {
  const source = sourceOf(testPath) ?? "";
  const isWrittenBy =
    path.basename(file, ".json") === path.basename(testPath, ".test.ts") &&
    source.split("\n").includes(RECORDER);
  return [
    ...(isWrittenBy
      ? []
      : [`${file}: ${testPath} doesn't write this file. Delete it.`]),
    ...(isPreparedInSilence(source)
      ? [
          `${file}: ${testPath} reaches into the sessionStore, and its recorder has to hear so from prepared().`,
        ]
      : []),
    ...plays.flatMap(({ unitId, profileIds = [] }) => {
      const claimed = profileIdsByUnit.get(unitId);
      return claimed === undefined
        ? [`${file}: there is no record ${unitId}.`]
        : profileIds
            .filter((profileId) => !claimed.includes(profileId))
            .map((id) => `${file}: ${unitId} doesn't claim ${id}.`);
    }),
  ];
}

/** The list starts with all that is owed, and then only loses lines. */
const shrunk = ({ rows, owedBefore }) =>
  owedLines(rows).filter(
    (line) => owedBefore === undefined || covers(owedBefore, line),
  );

const profileIdsOf = (unitClaims) =>
  new Map(
    unitClaims.map(({ unitId, claim }) => [unitId, claim.profileIds ?? []]),
  );

function readRecords(root) {
  const directory = path.join(root, PLAYS_PATH);
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory)
    .sort()
    .map((name) => ({
      file: `${PLAYS_PATH}/${name}`,
      ...JSON.parse(fs.readFileSync(path.join(directory, name), "utf8")),
    }));
}

/** Fails where the base can't be read: an unread list would let new debt in. */
function readOwedBefore(root) {
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const base = git("merge-base", "HEAD", "origin/master");
  return git("ls-tree", "--name-only", base, OWED_PATH) === ""
    ? undefined
    : JSON.parse(git("show", `${base}:${OWED_PATH}`));
}

function readOwed(root) {
  const file = path.join(root, OWED_PATH);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
}

/** Reads the plays, brings the list up to date with `write`, and checks both. */
function checkTablePlays({ root, unitClaims, profiles, write }) {
  const records = readRecords(root);
  const rows = buildTablePlays({ unitClaims, profiles, records });
  const owedBefore = readOwedBefore(root);
  if (write)
    fs.writeFileSync(
      path.join(root, OWED_PATH),
      `${JSON.stringify(shrunk({ rows, owedBefore }), null, 2)}\n`,
    );
  const issues = tablePlaysIssues({
    rows,
    profileIdsByUnit: profileIdsOf(unitClaims),
    records,
    owed: readOwed(root),
    owedBefore,
    sourceOf: (testPath) => {
      const file = path.join(root, testPath);
      return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : undefined;
    },
  });
  return { rows, issues };
}

function renderTablePlays(units) {
  const claimed = units.filter(({ tablePlays }) => tablePlays !== undefined);
  const count = (rows, status) =>
    rows.filter(({ tablePlays }) => tablePlays.status === status).length;
  const kinds = [...new Set(claimed.map(({ kind }) => kind))].sort();
  const row = (label, rows) =>
    `| ${label} | ${rows.length} | ${count(rows, "played")} | ${count(rows, "played-in-part")} | ${count(rows, "owed")} |`;
  return [
    "## Played By The Table",
    "",
    "| Kind | Supported | Played | In part | Not played |",
    "| --- | ---: | ---: | ---: | ---: |",
    ...kinds.map((kind) =>
      row(
        kind,
        claimed.filter((unit) => unit.kind === kind),
      ),
    ),
    row("All", claimed),
  ];
}

function runSelfTest() {
  const profiles = [
    { id: "spell.one", profileKind: "spell-invocation" },
    { id: "unit-feature.two", profileKind: "passive" },
    {
      id: "character-sheet.passive-defense-projection",
      profileKind: "character-sheet",
    },
  ];
  const claim = (unitId, profileIds, tag = "supported-profile") => ({
    unitId,
    claim: { tag, profileIds },
  });
  const act = (unitId, surfaces = SURFACES) => ({
    by: "act",
    unitId,
    place: "battle",
    surfaces,
  });
  const shown = (unitId, place, ...profileIds) => ({
    by: "difference",
    unitId,
    place,
    ...(profileIds.length === 0 ? {} : { profileIds }),
    surfaces: SURFACES,
  });
  const ward = "character-sheet.passive-defense-projection";
  const statusOf = (unit, plays) =>
    buildTablePlays({
      unitClaims: [unit],
      profiles,
      records: [{ testPath: "t", plays }],
    })[0]?.status;

  const spell = claim("spell", ["spell.one"]);
  assert.equal(statusOf(spell, []), "owed");
  assert.equal(statusOf(spell, [act("spell")]), "played");
  assert.equal(statusOf(spell, [act("other")]), "owed");
  assert.equal(statusOf(spell, [act("spell", ["regular"])]), "owed");
  assert.equal(statusOf(claim("no", [], "unsupported-profile"), []), undefined);
  // The sheet alone isn't a defence.
  assert.equal(
    statusOf(claim("w", [ward]), [shown("w", "sheet")]),
    "played-in-part",
  );
  assert.equal(
    statusOf(claim("w", [ward]), [shown("w", "sheet"), shown("w", "battle")]),
    "played",
  );
  // An act can't tell which of two parts it played.
  const both = claim("both", ["spell.one", "unit-feature.two"]);
  assert.equal(statusOf(both, [act("both")]), "owed");
  assert.equal(
    statusOf(both, [act("both"), shown("both", "battle", "spell.one")]),
    "played-in-part",
  );
  assert.equal(
    statusOf(both, [shown("both", "battle", "spell.one", "unit-feature.two")]),
    "played",
  );

  const issues = ({
    claims = [spell],
    plays = [],
    owed,
    owedBefore,
    file = "t.json",
    source = RECORDER,
  }) => {
    const records =
      plays.length === 0 ? [] : [{ file, testPath: "x/t.test.ts", plays }];
    return tablePlaysIssues({
      rows: buildTablePlays({ unitClaims: claims, profiles, records }),
      profileIdsByUnit: profileIdsOf(claims),
      records,
      owed,
      owedBefore,
      sourceOf: () => source,
    });
  };
  const line = "spell spell.one battle";
  const cast = [act("spell")];
  assert.deepEqual(issues({ owed: [line] }), []);
  assert.deepEqual(issues({ plays: cast, owed: [] }), []);
  assert.match(issues({ owed: [] })[0], /the table hasn't played it/);
  assert.match(issues({ plays: cast, owed: [line] })[0], /^spell .*: played/);
  assert.match(issues({ owed: [line, "gone p battle"] })[0], /^gone/);
  assert.match(issues({ owed: [line], owedBefore: [] })[0], /only shrinks/);
  for (const forged of [
    { source: "" },
    { source: `// ${RECORDER}` },
    { file: "forged.json" },
  ])
    assert.match(
      issues({ plays: cast, owed: [], ...forged })[0],
      /doesn't write this file/,
    );
  const seeded = `sessionStore.characters.set(sheet);\n${RECORDER}`;
  assert.match(
    issues({ plays: cast, owed: [], source: seeded })[0],
    /reaches into the sessionStore/,
  );
  assert.deepEqual(
    issues({ plays: cast, owed: [], source: `plays.prepared();\n${seeded}` }),
    [],
  );
  assert.match(
    issues({ plays: [...cast, act("typo")], owed: [] })[0],
    /no record typo/,
  );
  assert.match(
    issues({ plays: [...cast, shown("spell", "battle", "p")], owed: [] })[0],
    /spell doesn't claim p/,
  );

  // An owed record gains nothing without a play: no profile, no wider claim.
  const grown = [claim("spell", ["spell.one", "unit-feature.two"])];
  const two = "spell unit-feature.two battle";
  assert.match(
    issues({ claims: grown, owed: [line, two], owedBefore: [line] })[0],
    /^spell unit-feature\.two battle: new/,
  );
  const subset = [claim("spell", ["spell.one"], "profile-subset-supported")];
  const part = `${line} subset`;
  assert.match(issues({ owed: [line], owedBefore: [part] })[0], /only shrinks/);
  assert.deepEqual(
    issues({ claims: subset, owed: [part], owedBefore: [line] }),
    [],
  );

  const rows = (claims) =>
    buildTablePlays({ unitClaims: claims, profiles, records: [] });
  assert.deepEqual(shrunk({ rows: rows(grown), owedBefore: undefined }), [
    line,
    two,
  ]);
  assert.deepEqual(shrunk({ rows: rows(grown), owedBefore: [two] }), [two]);
}

module.exports = { checkTablePlays, renderTablePlays, runSelfTest };

if (require.main === module) runSelfTest();
