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
const RECORDER = "playsGoOnRecord(import.meta.filename)";
const SURFACES = ["chatgpt", "regular"];
const PLACES = ["battle", "sheet"];
const CLAIMED = new Set(["supported-profile", "profile-subset-supported"]);
const HOW_TO_PLAY =
  "Play it through the MCP tools on both surfaces, up to end_battle or the changed sheet, in a test that ends with playsGoOnRecord " +
  "(packages/mcp/src/table-plays.test-support.ts), or claim it as unsupported. See CONTRIBUTING.md, When A Capability Is Ready.";

// A Resistance on the sheet did nothing in battle once (#1272), so it has to
// show in both places.
const PLACES_BY_PROFILE = {
  "character-sheet.metamagic-battle-resource-bridge": ["battle"],
  "character-sheet.passive-defense-projection": ["battle", "sheet"],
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
        testPaths: [...new Set(own.map(({ testPath }) => testPath))].sort(),
        missing,
      };
    })
    .sort((left, right) => (left.unitId < right.unitId ? -1 : 1));
}

/** `owedBefore` is the list at the merge base, or undefined before there was one. */
function tablePlaysIssues({ rows, records, owed, owedBefore, sourceOf }) {
  const byId = new Map(rows.map((row) => [row.unitId, row]));
  const listed = new Set(owed);
  return [
    ...records.flatMap(({ file, testPath, plays }) => {
      const source = sourceOf(testPath);
      return [
        ...(source?.includes(RECORDER)
          ? []
          : [`${file}: ${testPath} doesn't write it any more. Delete it.`]),
        ...plays
          .filter(
            ({ place, surfaces }) =>
              !PLACES.includes(place) ||
              !surfaces.every((surface) => SURFACES.includes(surface)),
          )
          .map(
            ({ unitId }) =>
              `${file}: ${unitId} has an unknown place or surface.`,
          ),
      ];
    }),
    ...rows
      .filter(
        ({ unitId, status }) => status !== "played" && !listed.has(unitId),
      )
      .map(
        ({ unitId, missing }) =>
          `${unitId} is claimed as supported, and the table hasn't played ${missing
            .map(({ profileId, place }) => `${profileId} (${place})`)
            .join(", ")}. ${HOW_TO_PLAY}`,
      ),
    ...owed
      .filter((unitId) => (byId.get(unitId)?.status ?? "played") === "played")
      .map(
        (unitId) =>
          `${unitId} is ${byId.has(unitId) ? "played" : "no supported record"}. Take it off ${OWED_PATH}, or run node scripts/unit-profile-coverage-check.cjs --write.`,
      ),
    ...(owedBefore === undefined
      ? []
      : owed
          .filter((unitId) => !owedBefore.includes(unitId))
          .map(
            (unitId) =>
              `${unitId} is new on ${OWED_PATH}, which only shrinks. ${HOW_TO_PLAY}`,
          )),
  ];
}

/** The list starts with all that is owed, and then only loses records. */
function shrunk({ rows, owedBefore }) {
  return rows
    .filter(({ status }) => status !== "played")
    .map(({ unitId }) => unitId)
    .filter(
      (unitId) => owedBefore === undefined || owedBefore.includes(unitId),
    );
}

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

  const issues = ({ plays = [], owed, owedBefore, source = RECORDER }) => {
    const records =
      plays.length === 0 ? [] : [{ file: "f", testPath: "t", plays }];
    return tablePlaysIssues({
      rows: buildTablePlays({ unitClaims: [spell], profiles, records }),
      records,
      owed,
      owedBefore,
      sourceOf: () => source,
    });
  };
  assert.deepEqual(issues({ owed: ["spell"] }), []);
  assert.deepEqual(issues({ plays: [act("spell")], owed: [] }), []);
  assert.match(issues({ owed: [] })[0], /hasn't played spell\.one \(battle\)/);
  assert.match(
    issues({ plays: [act("spell")], owed: ["spell"] })[0],
    /is played/,
  );
  assert.match(issues({ owed: ["spell", "gone"] })[0], /no supported record/);
  assert.match(issues({ owed: ["spell"], owedBefore: [] })[0], /only shrinks/);
  assert.match(
    issues({ plays: [act("spell")], owed: [], source: "" })[0],
    /doesn't write it any more/,
  );

  const rows = [
    { unitId: "a", status: "owed" },
    { unitId: "b", status: "played" },
    { unitId: "c", status: "played-in-part" },
  ];
  assert.deepEqual(shrunk({ rows, owedBefore: undefined }), ["a", "c"]);
  assert.deepEqual(shrunk({ rows, owedBefore: ["a", "b"] }), ["a"]);
}

module.exports = { checkTablePlays, renderTablePlays, runSelfTest };

if (require.main === module) runSelfTest();
