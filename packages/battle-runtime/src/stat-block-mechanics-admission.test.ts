import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import burningHandsInput from "../../surface/content/burning_hands.json";
import armorChainMailInput from "../../surface/content/armor_chain_mail.json";
import disguiseSelfInput from "../../surface/content/disguise_self.json";
import magicMissileInput from "../../surface/content/magic_missile.json";
import goblinWarriorInput from "../../surface/content/stat_block_goblin_warrior.json";
import { statBlockId } from "@dnd/shared/game-facts";
import {
  SrdStatBlockRecordSchema,
  decodeSrdSurfaceSync,
} from "@dnd/surface/surface/schema";
import { srdSurface } from "@dnd/surface/surface/surface-catalog";
import type { StatBlockMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { installSrdSurface } from "@dnd/surface/surface/catalog-install";
import type { SurfaceMechanicsAdmission } from "@dnd/surface/surface/mechanics-admission";
import type {
  SrdStatBlockRecord,
  SrdSurface,
} from "@dnd/surface/surface/types";

import {
  admitCompleteStatBlockMechanics,
  admitCompleteStatBlockMechanicsGraph,
} from "./stat-block-mechanics-admission.ts";

const decode = (input: unknown): SrdStatBlockRecord =>
  Schema.decodeUnknownSync(SrdStatBlockRecordSchema, {
    onExcessProperty: "error",
  })(input);

const surface = decodeSrdSurfaceSync({
  kind: "srd-5.2.1-surface-catalog",
  units: [armorChainMailInput, magicMissileInput, burningHandsInput],
  statBlocks: [goblinWarriorInput],
});

const source = surface.statBlocks[0];
if (source === undefined) {
  throw new Error("Expected a decoded Stat Block fixture.");
}

const permissiveAdmission: SurfaceMechanicsAdmission = {
  admitUnit: () => ({ tag: "admitted" }),
  admitStatBlock: () => ({ tag: "admitted" }),
};

function surfaceWithStatBlock(statBlock: SrdStatBlockRecord): SrdSurface {
  return { ...surface, statBlocks: [statBlock] };
}

describe("complete Stat Block mechanics admission", () => {
  test("classifies every shipped Stat Block against the complete Surface graph", () => {
    const results = srdSurface.statBlocks.map((statBlock) =>
      admitCompleteStatBlockMechanicsGraph({
        statBlock,
        surface: srdSurface,
      }),
    );
    const admitted = results.filter(({ tag }) => tag === "admitted");
    const rejected = results.filter(({ tag }) => tag === "rejected");
    const issueReasonCounts = results
      .flatMap((result) => (result.tag === "rejected" ? result.issues : []))
      .reduce<Record<string, number>>((counts, { reason }) => {
        counts[reason] = (counts[reason] ?? 0) + 1;
        return counts;
      }, {});

    expect(results).toHaveLength(330);
    expect(admitted).toHaveLength(71);
    expect(rejected).toHaveLength(259);
    expect(issueReasonCounts).toEqual({
      unsupported_mechanics: 1240,
      no_admitted_procedure: 15,
      ambiguous_mechanics: 72,
      incomplete_graph: 15,
    });
  });

  test("admits an executable graph and is independent of authored identity", () => {
    const renamed = {
      ...source,
      id: statBlockId("stat_block_synthetic_renamed_goblin"),
      name: "Synthetic Renamed Creature",
    };

    expect(
      admitCompleteStatBlockMechanicsGraph({
        statBlock: source,
        surface,
      }),
    ).toEqual({ tag: "admitted" });
    expect(
      admitCompleteStatBlockMechanicsGraph({
        statBlock: renamed,
        surface: surfaceWithStatBlock(renamed),
      }),
    ).toEqual({ tag: "admitted" });
  });

  test("retains the Green Hag appearance duration at its unsupported invocation extension", () => {
    const statBlock = srdSurface.statBlocks.find(
      (record) => record.id === "stat_block_green_hag",
    );
    if (statBlock === undefined) {
      throw new Error("Expected the installed Green Hag Stat Block.");
    }

    const spellIds = new Set([
      "dancing_lights",
      "disguise_self",
      "invisibility",
      "minor_illusion",
      "ray_of_sickness",
    ]);
    expectUnsupportedDurationOverride(
      {
        kind: srdSurface.kind,
        units: srdSurface.units
          .filter(({ id }) => spellIds.has(id))
          .map((unit) => ({ ...unit, rulesExcerpt: "Spell test excerpt." })),
        statBlocks: [
          { ...statBlock, rulesExcerpt: "Stat Block test excerpt." },
        ],
      },
      { statBlockId: statBlock.id, action: 3, reference: 2, hours: 24 },
    );
  });

  test("carries an equivalent synthetic restriction through catalog installation", () => {
    const spell = {
      ...disguiseSelfInput,
      id: "synthetic_mirrored_mask",
      name: "Synthetic Mirrored Mask",
      rulesExcerpt: "Synthetic test Spell excerpt.",
    };
    const statBlock = {
      ...goblinWarriorInput,
      id: "stat_block_synthetic_mirror_tender",
      name: "Synthetic Mirror Tender",
      rulesExcerpt: "Synthetic test Stat Block excerpt.",
      statBlock: {
        ...goblinWarriorInput.statBlock,
        actions: [
          {
            kind: "executable",
            procedureOrdinal: 1,
            procedure: {
              kind: "spellcasting",
              name: "Synthetic Spellcasting",
              ability: "wis",
              groups: [
                {
                  kind: "at_will",
                  resourceRefs: { kind: "none" },
                  spells: [
                    {
                      spellId: spell.id,
                      restriction: {
                        authoredExpression: "Synthetic duration restriction.",
                        deltas: [
                          {
                            kind: "duration_override",
                            duration: { unit: "hour", amount: 7 },
                          },
                        ],
                      },
                    },
                  ],
                },
              ],
            },
            resourceRefs: { kind: "none" },
          },
        ],
      },
    };

    expectUnsupportedDurationOverride(
      {
        kind: "srd-5.2.1-surface-catalog",
        units: [spell],
        statBlocks: [statBlock],
      },
      { statBlockId: statBlock.id, action: 1, reference: 1, hours: 7 },
    );
  });

  test.each([
    {
      name: "absent",
      surfaceStatBlock: decode({
        ...goblinWarriorInput,
        id: "stat_block_synthetic_other_root",
        name: "Synthetic Other Root",
      }),
      message:
        "The Stat Block admission root is absent from the decoded Surface.",
    },
    {
      name: "mismatched",
      surfaceStatBlock: decode({
        ...goblinWarriorInput,
        name: "Synthetic Mismatched Root",
      }),
      message:
        "The Stat Block admission root does not match the decoded Surface member with that authored identity.",
    },
    {
      name: "reparsed-equivalent",
      surfaceStatBlock: decode(source),
      message:
        "The Stat Block admission root does not match the decoded Surface member with that authored identity.",
    },
  ])("rejects an $name Stat Block root", ({ surfaceStatBlock, message }) => {
    const result = admitCompleteStatBlockMechanicsGraph({
      statBlock: source,
      surface: surfaceWithStatBlock(surfaceStatBlock),
    });

    expect(result).toEqual({
      tag: "rejected",
      issues: [
        {
          reason: "incomplete_graph",
          mechanicsPath: {
            family: "statBlock",
            nodes: [{ kind: "singleton", role: "recordMechanics" }],
          },
          message,
        },
      ],
    });
  });

  test("walks general facts, traits, every action section, effects, triggers, and references", () => {
    const originalAction = source.statBlock.actions?.[0];
    const originalLegendaryAction = source.statBlock.actions?.[1];
    if (
      originalAction?.kind !== "executable" ||
      originalLegendaryAction?.kind !== "executable" ||
      originalAction.procedure.kind !== "attack_roll" ||
      originalLegendaryAction.procedure.kind !== "attack_roll"
    ) {
      throw new Error("Expected the fixture to contain two actions.");
    }
    const malformedAction = {
      ...originalAction,
      procedure: {
        ...originalAction.procedure,
        onHit: [
          {
            kind: "apply_condition",
            condition: "restrained",
            expiresAt: { kind: "target_next_turn_end" },
          },
          ...originalAction.procedure.onHit,
        ],
      },
    };
    const reaction = {
      kind: "executable",
      procedureOrdinal: 1,
      procedure: originalLegendaryAction.procedure,
      resourceRefs: { kind: "none" },
      trigger: {
        kind: "any_of",
        triggers: [
          { kind: "self_or_visible_creature_falls", rangeFeet: 60 },
          {
            kind: "targeted_by_named_spell",
            spellId: "unit_missing_synthetic_spell",
          },
        ],
      },
    };
    const bonusAction = {
      kind: "executable",
      procedureOrdinal: 1,
      procedure: {
        kind: "action_option",
        name: "Synthetic Unsupported Bonus Action",
        options: ["attack"],
      },
      resourceRefs: { kind: "none" },
    };
    const record = decode({
      ...source,
      statBlock: {
        ...source.statBlock,
        size: { kind: "alternatives", options: ["small", "medium"] },
        traits: [
          {
            name: "Synthetic Unsupported Trait",
            description: "A synthetic trait description.",
            effect: {
              kind: "caster_shared_resistance",
              chosenFrom: "resistances_list",
            },
          },
        ],
        actions: [malformedAction, originalLegendaryAction],
        bonusActions: [bonusAction],
        reactions: [reaction],
        legendaryActions: {
          uses: {
            kind: "lair_bonus",
            usesOutsideLair: 2,
            additionalUsesInLair: 1,
          },
          entries: [originalLegendaryAction],
        },
      },
    });

    const result = admitCompleteStatBlockMechanicsGraph({
      statBlock: record,
      surface: surfaceWithStatBlock(record),
    });
    expect(result.tag).toBe("rejected");
    if (result.tag !== "rejected") return;

    expect(normalizeAdmissionIssues(result.issues)).toEqual(
      [
        "ambiguous_mechanics|statBlock|singleton:generalFact",
        "ambiguous_mechanics|statBlock|occurrence:legendaryAction:1/singleton:extension",
        "incomplete_graph|statBlock|occurrence:reaction:1/singleton:extension/occurrence:extension:2/singleton:reference",
        "unsupported_mechanics|statBlock|occurrence:action:1/singleton:procedure",
        "unsupported_mechanics|statBlock|occurrence:action:1/singleton:procedure/occurrence:effect:1",
        "unsupported_mechanics|statBlock|occurrence:bonusAction:1/singleton:procedure",
        "unsupported_mechanics|statBlock|singleton:reaction",
        "unsupported_mechanics|statBlock|occurrence:reaction:1/singleton:extension",
        "unsupported_mechanics|statBlock|occurrence:reaction:1/singleton:extension/occurrence:extension:1",
        "unsupported_mechanics|statBlock|occurrence:reaction:1/singleton:extension/occurrence:extension:2",
        "unsupported_mechanics|statBlock|occurrence:reaction:1/singleton:procedure",
        "unsupported_mechanics|statBlock|occurrence:trait:1",
      ].sort(),
    );
  });

  test("rejects unresolved support, reaction trigger, and resource graph edges", () => {
    const originalAction = source.statBlock.actions?.[0];
    if (originalAction?.kind !== "executable") {
      throw new Error("Expected an executable action fixture.");
    }
    const decodedRecord = decode({
      ...source,
      statBlock: {
        ...source.statBlock,
        resources: [
          {
            ordinal: 1,
            ownership: "shared",
            limit: { kind: "daily", uses: 1 },
          },
        ],
        bonusActions: [
          {
            kind: "executable",
            procedureOrdinal: 1,
            procedure: {
              kind: "support",
              name: "Synthetic Unsupported Support",
              target: "self",
              effect: {
                kind: "apply_condition",
                condition: "blinded",
                expiresAt: { kind: "target_next_turn_end" },
              },
            },
            resourceRefs: { kind: "none" },
          },
        ],
        reactions: [
          {
            kind: "executable",
            procedureOrdinal: 1,
            procedure: originalAction.procedure,
            resourceRefs: { kind: "none" },
            trigger: {
              kind: "any_of",
              triggers: [
                { kind: "hit_by_attack_roll" },
                {
                  kind: "hit_by_attack_roll",
                  weaponFilter: {
                    kind: "specific_item",
                    itemId: armorChainMailInput.id,
                  },
                },
                {
                  kind: "takes_damage_from_creature",
                  requiresVisibleCreature: true,
                  rangeFeet: 5,
                },
                {
                  kind: "creature_casts_spell",
                  components: ["V"],
                  requiresVisibleCaster: true,
                },
                {
                  kind: "spell_save_outcome",
                  outcome: "success",
                  spellTargetsOnlySelf: true,
                },
              ],
            },
          },
        ],
      },
    });
    const decodedResource = decodedRecord.statBlock.resources?.[0];
    if (decodedResource === undefined) {
      throw new Error("Expected the decoded resource fixture.");
    }
    const record: SrdStatBlockRecord = {
      ...decodedRecord,
      statBlock: {
        ...decodedRecord.statBlock,
        resources: [decodedResource, decodedResource],
      },
    };

    const result = admitCompleteStatBlockMechanicsGraph({
      statBlock: record,
      surface: surfaceWithStatBlock(record),
    });
    expect(result.tag).toBe("rejected");
    if (result.tag !== "rejected") return;

    expect(
      result.issues
        .map(({ reason }) => reason)
        .reduce<Record<string, number>>((counts, reason) => {
          counts[reason] = (counts[reason] ?? 0) + 1;
          return counts;
        }, {}),
    ).toEqual({
      incomplete_graph: 1,
      unsupported_mechanics: 10,
    });

    const encodedRecord = Schema.encodeSync(SrdStatBlockRecordSchema)(
      decodedRecord,
    );
    const encodedResources = encodedRecord.statBlock.resources;
    if (encodedResources === undefined) {
      throw new Error("Expected encoded Stat Block resources.");
    }
    const invalidResourceInput = {
      ...encodedRecord,
      id: "stat_block_synthetic_invalid_resource",
      name: "Synthetic Invalid Resource",
      statBlock: {
        ...encodedRecord.statBlock,
        resources: encodedResources.map((resource) =>
          resource.limit.kind === "daily"
            ? { ...resource, limit: { ...resource.limit, uses: 0 } }
            : resource,
        ),
      },
    };
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(SrdStatBlockRecordSchema)(
          invalidResourceInput,
        ),
      ),
    ).toBe(true);

    const procedureChildrenRecord = decode({
      ...source,
      id: "stat_block_synthetic_procedure_children",
      name: "Synthetic Procedure Children",
      statBlock: {
        ...source.statBlock,
        actions: [
          ...(source.statBlock.actions ?? []),
          {
            kind: "executable",
            procedureOrdinal: 3,
            procedure: {
              kind: "support",
              name: "Synthetic Unsupported Action Support",
              target: "self",
              effect: {
                kind: "apply_condition",
                condition: "blinded",
                expiresAt: { kind: "target_next_turn_end" },
              },
            },
            resourceRefs: { kind: "none" },
          },
          {
            kind: "executable",
            procedureOrdinal: 4,
            procedure: {
              kind: "multiattack",
              name: "Synthetic Unsupported Multiattack Dispatch",
              dispatches: [
                {
                  procedureOrdinal: 3,
                  count: { kind: "literal", value: 1 },
                },
              ],
            },
            resourceRefs: { kind: "none" },
          },
          {
            kind: "executable",
            procedureOrdinal: 5,
            procedure: {
              kind: "save",
              name: "Synthetic Save With Success Effect",
              ability: "dex",
              dc: { kind: "fixed", dc: 12 },
              target: { kind: "one_creature_in_range", rangeFeet: 5 },
              onFail: {
                kind: "damage",
                damageType: "bludgeoning",
                amount: { kind: "fixed", static: 1 },
              },
              onSuccess: {
                kind: "apply_condition",
                condition: "blinded",
                expiresAt: { kind: "target_next_turn_end" },
              },
            },
            resourceRefs: { kind: "none" },
          },
        ],
      },
    });
    const procedureChildrenAdmission = admitCompleteStatBlockMechanicsGraph({
      statBlock: procedureChildrenRecord,
      surface: surfaceWithStatBlock(procedureChildrenRecord),
    });
    expect(procedureChildrenAdmission.tag).toBe("rejected");
    if (procedureChildrenAdmission.tag !== "rejected") return;
    expect(
      procedureChildrenAdmission.issues.some(
        ({ message }) =>
          message ===
          "The Multiattack dispatch does not resolve to a supported attack procedure.",
      ),
    ).toBe(true);
  });

  test("rejects a text-only graph while canonical installation may retain textOnly", () => {
    const { bonusActions: _bonusActions, ...statBlockWithoutBonusAction } =
      goblinWarriorInput.statBlock;
    const textOnlyStatBlock = {
      ...statBlockWithoutBonusAction,
      actions: [
        {
          kind: "textOnly",
          procedureOrdinal: 1,
          name: "Synthetic Text Procedure",
          description: "A synthetic retained source description.",
          reason: "unsupported_action_shape",
          resourceRefs: { kind: "none" },
        },
      ],
    };
    const record = decode({
      ...goblinWarriorInput,
      statBlock: textOnlyStatBlock,
    });
    const strictResult = admitCompleteStatBlockMechanicsGraph({
      statBlock: record,
      surface: surfaceWithStatBlock(record),
    });

    expect(strictResult.tag).toBe("rejected");
    if (strictResult.tag === "rejected") {
      expect(strictResult.issues.map(({ reason }) => reason)).toEqual([
        "unsupported_mechanics",
        "no_admitted_procedure",
      ]);
      expect(strictResult.issues).not.toHaveProperty("catalog");
    }

    const rejectedInstall = installSrdSurface({
      raw: {
        kind: "srd-5.2.1-surface-catalog",
        units: [
          {
            ...armorChainMailInput,
            rulesExcerpt: "Synthetic test Unit excerpt.",
          },
        ],
        statBlocks: [
          {
            ...goblinWarriorInput,
            statBlock: textOnlyStatBlock,
            rulesExcerpt: "Synthetic test Stat Block excerpt.",
          },
        ],
      },
      mechanicsAdmission: {
        ...permissiveAdmission,
        admitStatBlock: admitCompleteStatBlockMechanics,
      },
    });
    expect(rejectedInstall.tag).toBe("rejected");
    if (rejectedInstall.tag === "rejected") {
      expect(rejectedInstall).not.toHaveProperty("catalog");
    }

    const retainedByCanonicalPolicy = installSrdSurface({
      raw: {
        kind: "srd-5.2.1-surface-catalog",
        units: [
          {
            ...armorChainMailInput,
            rulesExcerpt: "Synthetic test Unit excerpt.",
          },
        ],
        statBlocks: [
          {
            ...goblinWarriorInput,
            statBlock: textOnlyStatBlock,
            rulesExcerpt: "Synthetic test Stat Block excerpt.",
          },
        ],
      },
      mechanicsAdmission: permissiveAdmission,
    });
    expect(retainedByCanonicalPolicy.tag).toBe("accepted");
  });

  test("reports spellcasting groups, references, and restriction extensions separately", () => {
    const decodedRecord = decode({
      ...goblinWarriorInput,
      statBlock: {
        ...source.statBlock,
        resources: [
          {
            ordinal: 1,
            ownership: "shared",
            limit: { kind: "daily", uses: 1 },
          },
          {
            ordinal: 2,
            ownership: "shared",
            limit: { kind: "daily", uses: 1 },
          },
        ],
        actions: [
          {
            kind: "executable",
            procedureOrdinal: 1,
            procedure: {
              kind: "spellcasting",
              name: "Synthetic Spellcasting",
              ability: "int",
              groups: [
                {
                  kind: "limited",
                  resourceRefs: {
                    kind: "some",
                    ordinals: [1],
                  },
                  spells: [
                    {
                      spellId: magicMissileInput.id,
                      restriction: {
                        authoredExpression: "synthetic restriction",
                        deltas: [
                          {
                            kind: "armor_class_already_includes_effect",
                            projection: "already_included",
                          },
                          {
                            kind: "target_limit",
                            target: "self",
                          },
                        ],
                      },
                    },
                    {
                      spellId: burningHandsInput.id,
                      restriction: {
                        authoredExpression: "synthetic included armor effect",
                        deltas: [
                          {
                            kind: "armor_class_already_includes_effect",
                            projection: "already_included",
                          },
                        ],
                      },
                    },
                    { spellId: armorChainMailInput.id },
                    {
                      spellId: "unit_missing_synthetic_spell",
                      restriction: {
                        authoredExpression: "synthetic missing included effect",
                        deltas: [
                          {
                            kind: "armor_class_already_includes_effect",
                            projection: "already_included",
                          },
                        ],
                      },
                    },
                  ],
                },
              ],
            },
            resourceRefs: { kind: "none" },
          },
        ],
      },
    });
    // Deliberately remove the declaration after schema decoding so the
    // profile's nested dependency path is exercised at its typed boundary.
    const decodedResources = decodedRecord.statBlock.resources;
    const declaredSecondResource = decodedResources?.[1];
    if (declaredSecondResource === undefined) {
      throw new Error("Expected the synthetic resource fixture.");
    }
    const record: SrdStatBlockRecord = {
      ...decodedRecord,
      statBlock: {
        ...decodedRecord.statBlock,
        resources: [declaredSecondResource],
      },
    };

    const result = admitCompleteStatBlockMechanicsGraph({
      statBlock: record,
      surface: surfaceWithStatBlock(record),
    });
    expect(result.tag).toBe("rejected");
    if (result.tag !== "rejected") return;

    expect(normalizeAdmissionIssues(result.issues)).toEqual(
      [
        "incomplete_graph|statBlock|occurrence:action:1/singleton:procedure/occurrence:extension:1/occurrence:dependency:1",
        "incomplete_graph|statBlock|occurrence:action:1/singleton:procedure/occurrence:extension:1/occurrence:reference:3",
        "incomplete_graph|statBlock|occurrence:action:1/singleton:procedure/occurrence:extension:1/occurrence:reference:4",
        // Removing the selected resource also invalidates the owning procedure graph.
        "unsupported_mechanics|statBlock|occurrence:action:1/singleton:procedure",
        "unsupported_mechanics|statBlock|occurrence:action:1/singleton:procedure/occurrence:extension:1",
        "unsupported_mechanics|statBlock|occurrence:action:1/singleton:procedure/occurrence:extension:1/occurrence:reference:1",
        "unsupported_mechanics|statBlock|occurrence:action:1/singleton:procedure/occurrence:extension:1/occurrence:reference:1/occurrence:extension:2",
        "unsupported_mechanics|statBlock|occurrence:action:1/singleton:procedure/occurrence:extension:1/occurrence:reference:3",
      ].sort(),
    );
  });
});

function expectUnsupportedDurationOverride(
  raw: unknown,
  expected: {
    readonly statBlockId: string;
    readonly action: number;
    readonly reference: number;
    readonly hours: number;
  },
) {
  expect(
    installSrdSurface({
      raw,
      mechanicsAdmission: {
        ...permissiveAdmission,
        admitStatBlock: admitCompleteStatBlockMechanics,
      },
    }),
  ).toMatchObject({
    tag: "rejected",
    issues: expect.arrayContaining([
      expect.objectContaining({
        phase: "admission",
        root: { kind: "statBlock", id: expected.statBlockId },
        reason: "unsupported_mechanics",
        mechanicsPath: {
          family: "statBlock",
          nodes: [
            { kind: "occurrence", role: "action", ordinal: expected.action },
            { kind: "singleton", role: "procedure" },
            { kind: "occurrence", role: "extension", ordinal: 1 },
            {
              kind: "occurrence",
              role: "reference",
              ordinal: expected.reference,
            },
            { kind: "occurrence", role: "extension", ordinal: 1 },
          ],
        },
        unsupportedSpellInvocationDelta: {
          kind: "duration_override",
          duration: { unit: "hour", amount: expected.hours },
        },
      }),
    ]),
  });
}

function normalizeAdmissionIssues(
  issues: readonly {
    readonly reason: string;
    readonly mechanicsPath: StatBlockMechanicsPath;
  }[],
): readonly string[] {
  return issues
    .map(({ reason, mechanicsPath }) => {
      const nodes = mechanicsPath.nodes.map((node) =>
        node.kind === "singleton"
          ? `${node.kind}:${node.role}`
          : `${node.kind}:${node.role}:${Number(node.ordinal)}`,
      );
      return `${reason}|${mechanicsPath.family}|${nodes.join("/")}`;
    })
    .sort();
}
