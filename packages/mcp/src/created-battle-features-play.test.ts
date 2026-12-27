import { describe, expect, it } from "vitest";
import { Schema } from "effect";
import { attacks, FactsSchema } from "./attack-facts-answers.test-support.ts";
import {
  accepted,
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  hits,
  rollsTwos,
  rollsSpellDamage,
  keepsListedOrder,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import {
  dealsDamageOfType,
  guardiansAroundTheCaster,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";

const HERO = "hero";
const RANGER = {
  name: HERO,
  classPath: ["class_ranger"],
  abilityScores: { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 10 },
  options: ["background_soldier", "species_human", "two_and_one:str:con"],
  byQuestion: { equipment_purchase: ["weapon_longsword"] },
} as const satisfies CharacterWishes;
const MONK = {
  name: HERO,
  classPath: [
    "class_monk",
    "class_monk",
    "class_monk",
    "class_monk",
    "class_monk",
  ],
  abilityScores: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 },
  options: ["background_soldier", "species_human", "two_and_one:dex:con"],
} as const satisfies CharacterWishes;
const CLERIC = {
  name: HERO,
  classPath: [
    "class_cleric",
    "class_cleric",
    "class_cleric",
    "class_cleric",
    "class_cleric",
  ],
  abilityScores: { str: 12, dex: 14, con: 13, int: 10, wis: 15, cha: 8 },
  options: ["background_soldier", "species_human", "spirit_guardians"],
} as const satisfies CharacterWishes;
const FIGHTER = {
  name: HERO,
  classPath: ["class_fighter"],
  abilityScores: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
  options: ["background_soldier", "species_halfling", "two_and_one:str:con"],
  byQuestion: { equipment_purchase: ["weapon_longsword"] },
} as const satisfies CharacterWishes;

async function starts(table: Table, wishes: CharacterWishes, heroFirst = true) {
  const characterId = await createsCharacter(table, wishes);
  await table.played("start_battle", {
    battleId: "battle:created-features",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: HERO,
        initiative: heroFirst ? 20 : 10,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: heroFirst ? 10 : 20,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  return characterId;
}

describe.each(SURFACES)(
  "created battle features on the %s surface",
  (surface) => {
    it(
      "Aura of Protection turns the Paladin's failed Dexterity save into a success",
      { timeout: 300_000 },
      async () => {
        let withoutAura = Number.NaN;
        for (const level of [5, 6]) {
          await Table.open(surface, async (table) => {
            const paladin = await createsCharacter(table, {
              name: "paladin",
              classPath: [
                "class_paladin",
                ...Array<string>(level - 1).fill("class_paladin"),
              ],
              abilityScores: {
                str: 15,
                dex: 10,
                con: 13,
                int: 8,
                wis: 12,
                cha: 14,
              },
              options: [
                "background_soldier",
                "species_human",
                "two_and_one:str:con",
              ],
            });
            const cleric = await createsCharacter(table, {
              ...CLERIC,
              name: "cleric",
              classPath: ["class_cleric"],
              options: ["background_soldier", "species_human", "sacred_flame"],
            });
            const started = await table.played("start_battle", {
              battleId: "battle:created-aura",
              initiativeMode: "direct",
              companionAdmissions: [],
              initialCombatants: [
                {
                  kind: "characterSession",
                  characterId: cleric,
                  combatantId: "cleric",
                  initiative: 20,
                  ammunitionStocks: [],
                },
                {
                  kind: "characterSession",
                  characterId: paladin,
                  combatantId: HERO,
                  initiative: 10,
                  ammunitionStocks: [],
                },
              ],
            });
            const full = Number(hitPointsOf(started, HERO));
            const savingThrow: Answer = (hole) => {
              if (hole.kind !== "savingThrowOutcome") return undefined;
              const bonus = expect.objectContaining({
                targetId: HERO,
                source: "emanationAura",
                delta: { kind: "fixedNumber", sign: "+", amount: 2 },
              });
              if (level === 6) expect(hole.targetBonuses).toContainEqual(bonus);
              else expect(hole.targetBonuses ?? []).not.toContainEqual(bonus);
              return {
                value: {
                  outcomes: [
                    {
                      targetId: HERO,
                      succeeded: level === 6,
                      d20TestRoll: { tag: "single", naturalD20: 11 },
                    },
                  ],
                },
              };
            };
            const burned = await table.act(casts("Sacred Flame"), [
              castsAt(HERO),
              savingThrow,
              ifAsked(rollsSpellDamage(2)),
            ]);
            const lost = full - Number(hitPointsOf(burned, HERO));
            expect(lost).toBe(level === 6 ? 0 : 2);
            if (level === 6)
              table.shows({
                unitId: "paladin_aura_of_protection",
                place: "battle",
                withRecord: lost,
                withoutRecord: withoutAura,
              });
            else withoutAura = lost;
            await table.goesOn();
          });
        }
      },
    );
    it(
      "Halfling Luck replaces a natural one with a hit",
      { timeout: 300_000 },
      async () => {
        let withoutLuck = Number.NaN;
        for (const use of [false, true]) {
          await Table.open(surface, async (table) => {
            await starts(table, FIGHTER);
            const javelinTarget: Answer = (hole) => {
              const fill = attacks(OGRE, {})(hole);
              if (fill === undefined) return undefined;
              const { attack } = Schema.decodeUnknownSync(
                Schema.Struct({
                  attack: Schema.Struct({
                    actorId: Schema.String,
                    requiresThrownWeaponLanding: Schema.Literal(true),
                    selection: Schema.Struct({ procedureRef: Schema.String }),
                  }),
                }),
              )(hole);
              console.log(
                "HALFLING_JAVELIN_TARGET_QUESTION",
                JSON.stringify({
                  hole,
                  requiredFact: "thrownWeaponLanding",
                  attackerId: attack.actorId,
                  procedureRef: attack.selection.procedureRef,
                }),
              );
              return {
                ...fill,
                spatialFacts: [
                  ...Schema.decodeUnknownSync(FactsSchema)(fill).spatialFacts,
                  {
                    kind: "thrownWeaponLanding",
                    attackerId: attack.actorId,
                    procedureRef: attack.selection.procedureRef,
                    // The table chooses this ground place, without coordinates.
                    positionId: "halfling-javelin-ground",
                  },
                ],
              };
            };
            let sentNaturalOne = false;
            const naturalOne: Answer = (hole) => {
              if (hole.kind !== "attackRoll") return undefined;
              if (!sentNaturalOne) {
                sentNaturalOne = true;
                return {
                  value: {
                    total: 6,
                    d20TestRoll: { tag: "single", naturalD20: 1 },
                  },
                };
              }
              expect(hole.d20TestNaturalOneRerolls).toEqual(expect.any(Array));
              return {
                value: {
                  total: 6,
                  d20TestRoll: { tag: "single", naturalD20: 1 },
                  d20TestRerolls: [
                    use
                      ? {
                          kind: "reroll",
                          effectKind: "d20_test_natural_one_reroll",
                          replacement: {
                            total: 20,
                            d20TestRoll: { tag: "single", naturalD20: 15 },
                          },
                        }
                      : {
                          kind: "decline",
                          effectKind: "d20_test_natural_one_reroll",
                        },
                  ],
                },
              };
            };
            const struck = await table.act(
              ({ summary }) =>
                summary === "Take the Attack action by throwing Javelin.",
              [
                javelinTarget,
                naturalOne,
                ifAsked(rollsTwos),
                ifAsked(declines),
              ],
            );
            const lost = 68 - Number(hitPointsOf(struck, OGRE));
            expect(lost).toBe(use ? 5 : 0);
            if (use)
              table.shows({
                unitId: "species_halfling_luck",
                place: "battle",
                withRecord: lost,
                withoutRecord: withoutLuck,
              });
            else withoutLuck = lost;
            await table.goesOn();
          });
        }
      },
    );

    it(
      "Relentless Endurance leaves the Orc on one Hit Point and spends its use",
      { timeout: 300_000 },
      async () => {
        let withoutEndurance = Number.NaN;
        let withoutEnduranceSheet: unknown;
        for (const use of [false, true]) {
          await Table.open(surface, async (table) => {
            const characterId = await starts(
              table,
              {
                ...FIGHTER,
                options: [
                  "background_soldier",
                  "species_orc",
                  "two_and_one:str:con",
                ],
              },
              false,
            );
            const disposition: Answer = (hole) => {
              if (hole.kind !== "attackDamageDisposition") return undefined;
              const { choices } = Schema.decodeUnknownSync(
                Schema.Struct({
                  choices: Schema.Array(
                    Schema.Record(Schema.String, Schema.Unknown),
                  ),
                }),
              )(hole);
              const selected = choices.find(
                ({ kind }) =>
                  kind === (use ? "zeroHitPointReplacement" : "ordinaryDamage"),
              );
              expect(selected).toBeDefined();
              return { value: selected };
            };
            const damage: Answer = (hole) =>
              hole.kind === "rolledDice"
                ? { value: [{ results: [8, 8] }] }
                : undefined;
            const struck = await table.act(
              ({ summary }) =>
                summary ===
                "Take the Attack action with Greatclub (roll damage).",
              [attacksFrom(HERO, 5), hits, damage, disposition],
            );
            const hp = Number(hitPointsOf(struck, HERO));
            expect(hp).toBe(use ? 1 : 0);
            if (use)
              table.shows({
                unitId: "orc_relentless_endurance",
                place: "battle",
                withRecord: hp,
                withoutRecord: withoutEndurance,
              });
            else withoutEndurance = hp;
            await table.act(
              ({ label }) => label === "End Turn",
              [
                ifAsked((hole) =>
                  hole.kind === "deathSavingThrow" ? { value: 10 } : undefined,
                ),
              ],
            );
            expect((await table.call("end_battle", {})).refused).toBe(false);
            const inspected = await accepted(
              table,
              "inspect_character_session",
              { characterId },
            );
            expect(inspected).toMatchObject({
              detail: {
                sheetProjection: {
                  currentHp: hp,
                  resources: expect.arrayContaining([
                    expect.objectContaining({
                      unitId: "orc_relentless_endurance",
                      expended: use ? 1 : 0,
                    }),
                  ]),
                },
              },
            });
            const {
              detail: { sheetProjection },
            } = Schema.decodeUnknownSync(
              Schema.Struct({
                detail: Schema.Struct({
                  sheetProjection: Schema.Struct({
                    currentHp: Schema.Number,
                    resources: Schema.Array(
                      Schema.Record(Schema.String, Schema.Unknown),
                    ),
                  }),
                }),
              }),
            )(inspected);
            if (use)
              table.shows({
                unitId: "orc_relentless_endurance",
                place: "sheet",
                withRecord: sheetProjection,
                withoutRecord: withoutEnduranceSheet,
              });
            else withoutEnduranceSheet = sheetProjection;
          });
        }
      },
    );
    it(
      "Spirit Guardians damages the Ogre at the end of its turn and spends a slot",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const characterId = await starts(table, CLERIC);
          await table.act(casts("Spirit Guardians"), [
            guardiansAroundTheCaster,
            dealsDamageOfType("radiant"),
          ]);
          await table.endTurn();
          const guarded = await table.act(
            ({ label }) =>
              label === `${OGRE} Ends Its Turn in Spirit Guardians`,
            [
              failsSave(OGRE),
              rollsFor("end-turn radiant damage (3d8)", [2, 2, 2]),
            ],
          );
          expect(hitPointsOf(guarded, OGRE)).toBe(62);
          await table.goesOn();
          expect(
            await accepted(table, "inspect_character_session", { characterId }),
          ).toMatchObject({
            detail: {
              sheetProjection: {
                spellSlots: expect.arrayContaining([
                  expect.objectContaining({ spellLevel: 3, expended: 1 }),
                ]),
              },
            },
          });
        });
      },
    );
    // spells.md, Hunter's Mark: an extra 1d6 Force damage whenever an attack hits.
    it(
      "Hunter's Mark adds damage and spends its free casting",
      { timeout: 300_000 },
      async () => {
        let withoutMark = Number.NaN;
        for (const marked of [false, true]) {
          await Table.open(surface, async (table) => {
            const characterId = await starts(table, RANGER);
            if (marked) {
              const discovery = await accepted(
                table,
                "discover_battle_acts",
                {},
              );
              console.log(
                "HUNTERS_MARK_PUBLIC_DISCOVERY",
                surface,
                JSON.stringify(discovery),
              );
              const {
                envelope: {
                  frontier: { acts },
                },
              } = Schema.decodeUnknownSync(
                Schema.Struct({
                  envelope: Schema.Struct({
                    frontier: Schema.Struct({
                      acts: Schema.Array(
                        Schema.Struct({
                          subject: Schema.Record(Schema.String, Schema.Unknown),
                          presentation: Schema.Unknown,
                        }),
                      ),
                    }),
                  }),
                }),
              )(discovery);
              const freeCast = acts.find(({ presentation }) =>
                Schema.is(
                  Schema.Struct({
                    kind: Schema.Literal("spell"),
                    invocation: Schema.Struct({
                      tag: Schema.Literal("spellAccessFreeCast"),
                      spellId: Schema.Literal("hunters_mark"),
                    }),
                  }),
                )(presentation),
              );
              if (freeCast === undefined)
                throw new Error(
                  "No public Hunter's Mark free-casting metadata",
                );
              await table.act(
                ({ subject, label, summary }) =>
                  surface === "regular"
                    ? JSON.stringify(subject) ===
                      JSON.stringify(freeCast.subject)
                    : `${label} ${summary}`.includes("Hunter's Mark") &&
                      `${label} ${summary}`.includes("Free casting"),
                [castsAt(OGRE)],
              );
            }
            const struck = await table.act(
              ({ summary }) =>
                summary === "Take the Attack action with Longsword.",
              [attacks(OGRE, {}), hits, rollsTwos, ifAsked(declines)],
            );
            const lost = 68 - Number(hitPointsOf(struck, OGRE));
            expect(lost).toBe(marked ? 7 : 5);
            if (marked)
              table.shows({
                unitId: "hunters_mark",
                place: "battle",
                withRecord: lost,
                withoutRecord: withoutMark,
              });
            else withoutMark = lost;
            await table.goesOn();
            expect(await accepted(table, "list_characters", {})).toMatchObject({
              characters: expect.arrayContaining([
                expect.objectContaining({
                  characterId,
                  resources: expect.arrayContaining([
                    expect.objectContaining({
                      spellId: "hunters_mark",
                      expended: marked ? 1 : 0,
                    }),
                  ]),
                }),
              ]),
            });
          });
        }
      },
    );

    // classes.md, Stunning Strike: spend one Focus Point; a failed Constitution
    // save leaves the target Stunned until the start of the Monk's next turn.
    it(
      "Stunning Strike stuns the target and spends one Focus Point",
      { timeout: 300_000 },
      async () => {
        let withoutStrike: readonly string[] = [];
        for (const use of [false, true]) {
          await Table.open(surface, async (table) => {
            const characterId = await starts(table, MONK);
            const choosesStrike: Answer = (hole) =>
              hole.kind === "triggeredUseDecision" &&
              hole.label === "Stunning Strike"
                ? { value: use ? "use" : "decline" }
                : undefined;
            const struck = await table.act(
              ({ summary }) =>
                summary === "Take the Attack action with Unarmed Strike.",
              [
                attacks(OGRE, {}),
                hits,
                choosesStrike,
                ifAsked(keepsListedOrder),
                ifAsked(failsSave(OGRE)),
                ifAsked(rollsTwos),
                ifAsked(declines),
              ],
            );
            const conditions =
              struck.operation.result.envelope.checkpoint.combatants.find(
                ({ combatantId }) => combatantId === OGRE,
              )?.conditions;
            expect([...(conditions ?? [])].sort()).toEqual(
              use ? ["incapacitated", "stunned"] : [],
            );
            if (use)
              table.shows({
                unitId: "monk_stunning_strike",
                place: "battle",
                withRecord: conditions,
                withoutRecord: withoutStrike,
              });
            else withoutStrike = conditions ?? [];
            await table.goesOn();
            expect(await accepted(table, "list_characters", {})).toMatchObject({
              characters: expect.arrayContaining([
                expect.objectContaining({
                  characterId,
                  resources: expect.arrayContaining([
                    expect.objectContaining({
                      unitId: "monk_monks_focus",
                      expended: use ? 1 : 0,
                    }),
                  ]),
                }),
              ]),
            });
          });
        }
      },
    );
  },
);

playsGoOnRecord(import.meta.filename);
