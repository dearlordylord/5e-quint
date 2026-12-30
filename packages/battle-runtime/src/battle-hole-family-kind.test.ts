// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.HOLE_FAMILY_VOCABULARY

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  longswordWeaponMasterySelections,
  requireHole,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  BattleFillSchema,
  battleFillKind,
  battleHoleAcceptsFill,
  battleHoleFamilyKind,
  battleSubjectKind,
  type BattleFill,
  type BattleHole,
  type BattleSubject,
} from "./index.ts";

type BattleHoleFrontierRow = {
  readonly subject: string;
  readonly id: string;
  readonly holeKind?: string | null;
  readonly fillKind?: string | null;
  readonly subjectKind?: string | null;
  readonly tag?: string;
  readonly action?: string;
  readonly command?: string;
  readonly option?: string;
  readonly spellAction?: string;
};

type BattleSubjectKindCase = {
  readonly tag: string;
  readonly discriminator?:
    | "action"
    | "compelledNextTurnBehavior"
    | "option"
    | "spellAction";
  readonly discriminatorValue?: string;
  readonly subjectKind: string;
};

const battleHoleFrontierPath = new URL(
  "../../../plans/rules-kernel-coverage/battle-hole-frontier.jsonl",
  import.meta.url,
);
const repoRootPath = fileURLToPath(new URL("../../..", import.meta.url));
const require = createRequire(import.meta.url);
const { extractBattleSubjectKindCases } =
  require("../../../scripts/battle-subject-kind-folds.cjs") as {
    readonly extractBattleSubjectKindCases: (
      rootPath: string,
    ) => readonly BattleSubjectKindCase[];
  };

function battleHoleFamilyRows(): readonly BattleHoleFrontierRow[] {
  return readFileSync(battleHoleFrontierPath, "utf8")
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as BattleHoleFrontierRow)
    .filter((row) => row.subject === "battle-hole-family");
}

function battleFillKindRows(): readonly BattleHoleFrontierRow[] {
  return battleFrontierRows().filter(
    (row) => row.subject === "battle-fill-kind",
  );
}

function battleSubjectKindRows(): readonly BattleHoleFrontierRow[] {
  return battleFrontierRows().filter(
    (row) => row.subject === "battle-subject-kind",
  );
}

function battleFrontierRows(): readonly BattleHoleFrontierRow[] {
  return readFileSync(battleHoleFrontierPath, "utf8")
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as BattleHoleFrontierRow);
}

function battleSubjectKindCases(): readonly BattleSubjectKindCase[] {
  return extractBattleSubjectKindCases(repoRootPath);
}

function subjectForKindCase(subjectKindCase: BattleSubjectKindCase) {
  const discriminatorFields =
    subjectKindCase.discriminator === undefined
      ? {}
      : {
          [subjectKindCase.discriminator]: subjectKindCase.discriminatorValue,
        };
  // The mapping under test reads only protocol discriminator fields; full
  // branded ids and payloads are irrelevant for this schema-derived contract.
  return {
    tag: subjectKindCase.tag,
    ...discriminatorFields,
  } as BattleSubject;
}

describe("battle hole family kind vocabulary", () => {
  test("BattleHole mapping matches the frontier registry", () => {
    for (const row of battleHoleFamilyRows()) {
      expect(row.holeKind, `${row.id} must have a hole kind`).toEqual(
        expect.any(String),
      );
      // The mapping under test reads only `kind`; full hole payloads are
      // irrelevant for this registry contract.
      const hole = { kind: row.holeKind } as BattleHole;
      expect(battleHoleFamilyKind(hole), row.id).toBe(row.holeKind);
    }
  });

  test("BattleFill mapping matches the frontier registry", () => {
    for (const row of battleFillKindRows()) {
      expect(row.fillKind, `${row.id} must have a fill kind`).toEqual(
        expect.any(String),
      );
      // The mapping under test reads only `kind`; full fill payloads are
      // irrelevant for this registry contract.
      const fill = { kind: row.fillKind } as BattleFill;
      expect(battleFillKind(fill), row.id).toBe(row.fillKind);
    }
  });

  test("accepts the canonical Ability Check fill for a Spellcasting Ability Check hole", () => {
    // The compatibility relation reads only protocol kinds; full payloads are
    // irrelevant for this boundary contract.
    const spellcastingAbilityCheckHole = {
      kind: "spellcastingAbilityCheck",
    } as BattleHole;
    const abilityCheckFill = { kind: "abilityCheck" } as BattleFill;
    const unrelatedFill = { kind: "rolledDice" } as BattleFill;

    expect(
      battleHoleAcceptsFill(spellcastingAbilityCheckHole, abilityCheckFill),
    ).toBe(true);
    expect(
      battleHoleAcceptsFill(spellcastingAbilityCheckHole, unrelatedFill),
    ).toBe(false);
  });

  test("accepts that a move or an attack isn't taken only where the hole says so", () => {
    const notTaken = { kind: "notTaken" } as BattleFill;
    for (const kind of ["movement", "targetChoice"] as const) {
      const hole = { kind } as BattleHole;
      const optional = { kind, acceptsNotTaken: true } as BattleHole;
      expect(battleHoleAcceptsFill(hole, notTaken)).toBe(false);
      expect(battleHoleAcceptsFill(optional, notTaken)).toBe(true);
    }
  });

  test("accepts an object fill only when the ordinary attack target hole opts in", () => {
    const withoutMastery = fighterVsGoblinBattle();
    const withMastery = fighterVsGoblinBattle({
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const targetHole = (state: typeof withoutMastery) =>
      requireHole(
        resolveBattleSubject({
          state,
          subject: fighterAttackSubject(state),
          fills: [],
        }),
        "targetChoice",
      );
    const optedIn = targetHole(withoutMastery);
    const other = targetHole(withMastery);
    const decodeFill = Schema.decodeUnknownSync(BattleFillSchema);
    const objectFill = decodeFill({
      kind: "objectTargetChoice",
      holeId: optedIn.holeId,
      value: "training-dummy",
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: fighterId,
          objectId: "training-dummy",
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: 15,
          damageDisposition: { kind: "hitPoints", hitPoints: 30 },
        },
      ],
    });
    const creatureFill = decodeFill({
      kind: "targetChoice",
      holeId: optedIn.holeId,
      value: goblinId,
    });

    expect(optedIn.attack?.acceptsObjectTarget).toBe(true);
    expect(other.attack?.acceptsObjectTarget).toBeUndefined();
    expect(battleHoleAcceptsFill(optedIn, objectFill)).toBe(true);
    expect(battleHoleAcceptsFill(other, objectFill)).toBe(false);
    expect(battleHoleAcceptsFill(optedIn, creatureFill)).toBe(true);
    expect(battleHoleAcceptsFill(other, creatureFill)).toBe(true);
  });

  test("BattleSubject mapping matches the frontier registry", () => {
    const rowsBySubjectKind = new Map<string, BattleHoleFrontierRow>();
    for (const row of battleSubjectKindRows()) {
      if (typeof row.subjectKind !== "string") {
        throw new Error(`${row.id} must have a subject kind`);
      }
      rowsBySubjectKind.set(row.subjectKind, row);
    }
    const exercisedSubjectKinds = new Set<string>();
    for (const subjectKindCase of battleSubjectKindCases()) {
      expect(
        rowsBySubjectKind.has(subjectKindCase.subjectKind),
        `${subjectKindCase.tag}.${subjectKindCase.discriminator ?? "tag"}:${subjectKindCase.discriminatorValue ?? subjectKindCase.tag} must have a subject-kind row`,
      ).toBe(true);
      expect(
        battleSubjectKind(subjectForKindCase(subjectKindCase)),
        `${subjectKindCase.tag}.${subjectKindCase.discriminator ?? "tag"}:${subjectKindCase.discriminatorValue ?? subjectKindCase.tag}`,
      ).toBe(subjectKindCase.subjectKind);
      exercisedSubjectKinds.add(subjectKindCase.subjectKind);
    }
    for (const row of battleSubjectKindRows()) {
      if (typeof row.subjectKind !== "string") {
        throw new Error(`${row.id} must have a subject kind`);
      }
      expect(
        exercisedSubjectKinds.has(row.subjectKind),
        `${row.id} must be exercised by at least one schema-derived subject case`,
      ).toBe(true);
    }
  });
});
