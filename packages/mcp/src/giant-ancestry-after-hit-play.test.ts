// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-after-hit
// .references/srd-5.2.1/character-origins.md:260 (Goliath, Giant Ancestry):
// "you can use the chosen benefit a number of times equal to your Proficiency
// Bonus, and you regain all expended uses when you finish a Long Rest".
// character-origins.md:264 (Fire's Burn): "When you hit a target with an attack
// roll and deal damage to it, you can also deal 1d10 Fire damage to that
// target."
// character-origins.md:266 (Frost's Chill): "you can also deal 1d6 Cold damage
// to that target and reduce its Speed by 10 feet until the start of your next
// turn."
// character-origins.md:268 (Hill's Tumble): "When you hit a Large or smaller
// creature with an attack roll and deal damage to it, you can give that target
// the Prone condition."
// The table makes three Goliath Fighters with the creation tools, one for each
// benefit, and plays them against an Ogre, which is Large.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const FIRE = "fire";
const FROST = "frost";
const HILL = "hill";
const OGRE = "ogre";
const GIANT_ANCESTRY = "species_goliath_giant_ancestry";
const AFTER_HIT_PROFILE = "unit-feature.giant-ancestry-after-hit";
const USE_COUNT_PROFILE = "character-sheet.class-feature-use-count-resource";
/** stat_block_ogre: "HP 68", "Speed 40 ft." */
const OGRE_HIT_POINTS = 68;
const OGRE_SPEED = 40;

const goliath = (table: Table, name: string, benefit: string) =>
  createsCharacter(table, {
    name,
    classPath: ["class_fighter"],
    abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_goliath",
      benefit,
      "two_and_one:str:con",
    ],
    holds: "weapon_javelin",
  });

const SheetSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        sheetProjection: Schema.Struct({
          resources: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      }),
    }),
  }),
});

/** The Giant Ancestry uses as the Character Sheet counts them. */
async function sheetUses(table: Table, characterId: string) {
  const { json } = await table.call("inspect_character_session", {
    characterId,
  });
  return Schema.decodeUnknownSync(SheetSchema)(
    json,
  ).operation.result.detail.sheetProjection.resources.find(
    ({ unitId }) => unitId === GIANT_ANCESTRY,
  );
}

async function startsBattle(table: Table) {
  const fire = await goliath(table, FIRE, "fires_burn");
  const frost = await goliath(table, FROST, "frosts_chill");
  const hill = await goliath(table, HILL, "hills_tumble");
  const unspentUses = await sheetUses(table, fire);
  const character = (
    characterId: string,
    name: string,
    initiative: number,
  ) => ({
    kind: "characterSession",
    characterId,
    combatantId: name,
    initiative,
    ammunitionStocks: [],
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:giant-ancestry-after-hit",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(fire, FIRE, 20),
      character(frost, FROST, 15),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 12,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
      character(hill, HILL, 10),
    ],
  });
  if (refused) throw new Error(text);
  return { fire, frost, hill, unspentUses };
}

const javelin = ({ summary }: { readonly summary: string }) =>
  summary === "Take the Attack action with Javelin.";
const moves = ({ label }: { readonly label: string }) => label === "Move";

/** Walks 10 feet, and leaves the reach of these creatures. */
const walks =
  (provokedOpportunityAttacks: readonly Json[]): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet: 10,
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks,
          },
        }
      : undefined;

const isDecision = (hole: Json, label: string) =>
  hole.kind === "triggeredUseDecision" &&
  typeof hole.label === "string" &&
  hole.label.startsWith(label);
/** Answers the decision whose label starts so. */
const decides =
  (label: string, value: string): Answer =>
  (hole) =>
    isDecision(hole, label) ? { value } : undefined;
/** Savage Attacker, of the Soldier background, isn't used. */
const noSavageAttacker = decides(
  "Use Savage Attacker with this hit's damage roll",
  "decline",
);

const decisionsIn = (questions: readonly Json[]) =>
  questions
    .filter(({ kind }) => kind === "triggeredUseDecision")
    .map(({ label }) => label);

const CombatantsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.optionalKey(
            Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
          ),
        }),
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.String),
              movement: Schema.Struct({ speedFeet: Schema.Number }),
              origin: Schema.optionalKey(
                Schema.Struct({
                  execution: Schema.optionalKey(
                    Schema.Struct({
                      procedureBindings: Schema.Array(
                        Schema.Struct({
                          procedure: Schema.Struct({
                            source: Schema.optionalKey(
                              Schema.Struct({
                                resourcePoolRef: Schema.optionalKey(
                                  Schema.String,
                                ),
                              }),
                            ),
                            execution: Schema.optionalKey(
                              Schema.Struct({ kind: Schema.String }),
                            ),
                          }),
                        }),
                      ),
                    }),
                  ),
                  resources: Schema.optionalKey(
                    Schema.Array(
                      Schema.Struct({
                        resourcePoolRef: Schema.String,
                        usesRemaining: Schema.optionalKey(Schema.Number),
                      }),
                    ),
                  ),
                }),
              ),
            }),
          ),
        }),
      }),
    }),
  }),
});

async function battle(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(CombatantsSchema)(json).operation.result
    .envelope;
}

async function combatant(table: Table, id: string) {
  const found = (await battle(table)).checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
  if (found === undefined) throw new Error(`No combatant ${id}.`);
  return found;
}

/** The Giant Ancestry uses that the battle has left for the Goliath. */
async function usesLeft(table: Table, id: string) {
  const { origin } = await combatant(table, id);
  const pool = origin?.execution?.procedureBindings.find(
    ({ procedure }) => procedure.execution?.kind === "giantAncestryAfterHit",
  )?.procedure.source?.resourcePoolRef;
  return origin?.resources?.find(
    ({ resourcePoolRef }) => resourcePoolRef === pool,
  )?.usesRemaining;
}

const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ code: Schema.String }),
    }),
  }),
});

/**
 * The play stops at the decision of this label. Each wrong answer to it is
 * refused, and the decision stays open.
 */
async function refusesWrongAnswers(
  table: Table,
  label: string,
): Promise<readonly string[]> {
  const holes = (await battle(table)).frontier.holes ?? [];
  const decision = holes.find((hole) => isDecision(hole, label));
  if (decision === undefined) throw new Error(`${label} isn't asked.`);
  const wrong = [
    { value: "always" },
    { value: "use", holeId: `${String(decision.holeId)}:other` },
  ];
  const codes: string[] = [];
  for (const fill of wrong) {
    const { json } = await table.tries({
      kind: decision.kind,
      holeId: decision.holeId,
      ...fill,
    });
    codes.push(
      Schema.decodeUnknownSync(RefusedSchema)(json).operation.result.details
        .code,
    );
    const after = (await battle(table)).frontier.holes ?? [];
    expect(after.some((hole) => hole.holeId === decision.holeId)).toBe(true);
  }
  return codes;
}

const WRONG_ANSWERS = ["INVALID_ARGUMENTS", "BATTLE_FILL_HOLE_MISMATCH"];

/** Why the open act can't be cancelled any more, as the tools say. */
async function cancellationOf(table: Table): Promise<string | undefined> {
  // A regular host reads it with the battle state, a ChatGPT host with the
  // play session.
  const text = [
    (await table.call("read_play_session", {})).text,
    (await table.call("read_battle_state", {})).text,
  ].join("\n");
  expect(text).not.toContain("expectedSelectionId");
  return /"kind":"unavailable","reason":"([A-Za-z]+)"/u.exec(text)?.[1];
}

/** Plays until nobody answers the open question. */
async function stopsAt(table: Table, play: Promise<unknown>): Promise<void> {
  await expect(play).rejects.toThrow("Nobody answers");
  await table.call("read_battle_state", {});
}

describe.each(SURFACES)("Giant Ancestry on the %s surface", (surface) => {
  it(
    "a Goliath's benefit after a hit runs and spends its uses",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const { fire, frost, hill, unspentUses } = await startsBattle(table);
        expect(unspentUses).toMatchObject({ count: 2, expended: 0 });
        expect(await usesLeft(table, FIRE)).toBe(2);

        // Round 1: Fire's javelin hits the Ogre. Burn's die joins the roll.
        const burned: Json[] = [];
        await stopsAt(
          table,
          table.act(javelin, [
            noting(burned),
            attacksFrom(OGRE, 5),
            hits,
            noSavageAttacker,
          ]),
        );
        expect(await refusesWrongAnswers(table, "Fire's Burn")).toEqual(
          WRONG_ANSWERS,
        );
        const struck = await table.settle(
          await table.played("read_battle_state", {}),
          [noting(burned), decides("Fire's Burn", "use"), rollsTwos],
        );
        expect(decisionsIn(burned)).toContain(
          "Fire's Burn: 1d10 Fire damage with this hit's damage roll",
        );
        // 2 + 3 Piercing and 2 Fire damage.
        expect(hitPointsOf(struck, OGRE)).toBe(OGRE_HIT_POINTS - 7);
        expect(await usesLeft(table, FIRE)).toBe(1);
        await table.endTurn();

        // Frost's javelin hits, and Chill lowers the Ogre's Speed.
        await stopsAt(
          table,
          table.act(javelin, [attacksFrom(OGRE, 5), hits, noSavageAttacker]),
        );
        expect(await refusesWrongAnswers(table, "Frost's Chill")).toEqual(
          WRONG_ANSWERS,
        );
        const chilled = await table.settle(
          await table.played("read_battle_state", {}),
          [decides("Frost's Chill", "use"), rollsTwos],
        );
        expect(hitPointsOf(chilled, OGRE)).toBe(OGRE_HIT_POINTS - 14);
        expect((await combatant(table, OGRE)).movement.speedFeet).toBe(
          OGRE_SPEED - 10,
        );
        expect(await usesLeft(table, FROST)).toBe(1);
        await table.endTurn();

        // The Ogre walks away from Fire. Its Opportunity Attack uses Burn again.
        const provoked = await table.act(moves, [
          walks([{ reactorId: FIRE, distanceFeet: 5 }]),
        ]);
        await table.react(provoked, "opportunityAttack", [
          hits,
          noSavageAttacker,
          decides("Fire's Burn", "use"),
          rollsTwos,
        ]);
        expect(
          hitPointsOf(await table.played("read_battle_state", {}), OGRE),
        ).toBe(OGRE_HIT_POINTS - 21);
        expect(await usesLeft(table, FIRE)).toBe(0);
        await table.endTurn();
        // Chill lasts until the start of Frost's next turn.
        expect((await combatant(table, OGRE)).movement.speedFeet).toBe(
          OGRE_SPEED - 10,
        );

        // Hill's javelin hits the Large Ogre, and Tumble knocks it Prone.
        await stopsAt(
          table,
          table.act(javelin, [
            attacksFrom(OGRE, 5),
            hits,
            noSavageAttacker,
            rollsTwos,
          ]),
        );
        expect(await refusesWrongAnswers(table, "Hill's Tumble")).toEqual(
          WRONG_ANSWERS,
        );
        const standing = (await combatant(table, OGRE)).conditions;
        expect(standing).not.toContain("prone");
        await table.settle(await table.played("read_battle_state", {}), [
          decides("Hill's Tumble", "use"),
        ]);
        const tumbled = (await combatant(table, OGRE)).conditions;
        expect(tumbled).toContain("prone");
        expect(await usesLeft(table, HILL)).toBe(1);
        await table.endTurn();
        expect((await combatant(table, OGRE)).movement.speedFeet).toBe(
          OGRE_SPEED - 10,
        );

        // Round 2: Fire has no use left, so Burn isn't offered.
        const unhit = Number(
          hitPointsOf(await table.played("read_battle_state", {}), OGRE),
        );
        expect(unhit).toBe(OGRE_HIT_POINTS - 26);
        const spent: Json[] = [];
        const plain = await table.act(javelin, [
          noting(spent),
          attacksFrom(OGRE, 5),
          hits,
          noSavageAttacker,
          rollsTwos,
        ]);
        expect(decisionsIn(spent)).not.toContainEqual(
          expect.stringContaining("Fire's Burn"),
        );
        await table.endTurn();
        // Chill ends at the start of Frost's turn.
        expect((await combatant(table, OGRE)).movement.speedFeet).toBe(
          OGRE_SPEED,
        );
        const shows = (withRecord: unknown, withoutRecord: unknown) =>
          table.shows({
            unitId: GIANT_ANCESTRY,
            place: "battle",
            profileIds: [AFTER_HIT_PROFILE],
            withRecord,
            withoutRecord,
          });
        // The same javelin hit, with Fire's Burn and with no use left.
        shows(
          `${OGRE_HIT_POINTS - Number(hitPointsOf(struck, OGRE))} damage`,
          `${unhit - Number(hitPointsOf(plain, OGRE))} damage`,
        );
        shows(`Speed ${OGRE_SPEED - 10}`, `Speed ${OGRE_SPEED}`);
        shows(tumbled, standing);
        await table.goesOn();

        const spentUses = await sheetUses(table, fire);
        expect(spentUses).toEqual({
          tag: "useCountResource",
          unitId: GIANT_ANCESTRY,
          count: 2,
          expended: 2,
        });
        expect(await sheetUses(table, frost)).toMatchObject({ expended: 1 });
        expect(await sheetUses(table, hill)).toMatchObject({ expended: 1 });
        table.shows({
          unitId: GIANT_ANCESTRY,
          place: "sheet",
          profileIds: [USE_COUNT_PROFILE],
          withRecord: spentUses,
          withoutRecord: unspentUses,
        });
        const tried = await table.call(
          surface === "chatgpt"
            ? "spend_limited_use"
            : "apply_character_session_operation",
          {
            characterId: frost,
            operation: { kind: "spendLimitedUse", unitId: GIANT_ANCESTRY },
          },
        );
        expect(tried.refused).toBe(true);
        expect(tried.text).toContain(
          "Giant Ancestry is used in a battle, when the character hits with an attack roll: the Character Sheet can't spend its uses outside one.",
        );
      });
    },
  );

  it(
    "a declined benefit spends no use, and its act can't be cancelled after the roll",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        for (const [actor, label] of [
          [FIRE, "Fire's Burn"],
          [FROST, "Frost's Chill"],
        ] as const) {
          await stopsAt(
            table,
            table.act(javelin, [attacksFrom(OGRE, 5), hits, noSavageAttacker]),
          );
          expect(await cancellationOf(table)).toBe("acceptedOutcome");
          const declined = await table.settle(
            await table.played("read_battle_state", {}),
            [decides(label, "decline"), rollsTwos],
          );
          expect(declined.operation.result.envelope.frontier.kind).toBe("acts");
          expect(await usesLeft(table, actor)).toBe(2);
          await table.endTurn();
        }
        expect((await combatant(table, OGRE)).movement.speedFeet).toBe(
          OGRE_SPEED,
        );
        await table.endTurn();
        await stopsAt(
          table,
          table.act(javelin, [
            attacksFrom(OGRE, 5),
            hits,
            noSavageAttacker,
            rollsTwos,
          ]),
        );
        expect(await cancellationOf(table)).toBe("acceptedOutcome");
        await table.settle(await table.played("read_battle_state", {}), [
          decides("Hill's Tumble", "decline"),
        ]);
        expect(await usesLeft(table, HILL)).toBe(2);
        expect((await combatant(table, OGRE)).conditions).toEqual([]);
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
