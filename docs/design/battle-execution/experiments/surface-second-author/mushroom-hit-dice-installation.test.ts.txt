import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { UnitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, it } from "vitest";
import { renderMushroomPublication } from "./mushroom-publication.ts";
import {
  decodeMushroomCollections,
  mushroomCollectionFacts,
} from "./surface/mushroom-collections.ts";
import { decodeUnitRecordSync } from "./surface/schema.ts";

const fixture = fileURLToPath(
  new URL("../fixtures/hit-dice-relation/", import.meta.url),
);

it("publishes new hit-dice identities before the Unit admission boundary", () => {
  const authorDirectory = mkdtempSync(join(tmpdir(), "mushroom-hit-dice-"));
  try {
    cpSync(fixture, authorDirectory, { recursive: true });
    const unitsFile = join(authorDirectory, "units.dhall");
    const declarations = readFileSync(unitsFile, "utf8")
      .replaceAll("synthetic_reef_edge", "synthetic_slate_edge")
      .replaceAll("synthetic_reef_followup", "synthetic_slate_followup")
      .replace("Synthetic Reef Edge", "Synthetic Slate Edge")
      .replace("Synthetic Reef Follow-up", "Synthetic Slate Follow-up");
    writeFileSync(unitsFile, declarations);
    const publication = Result.getOrThrow(
      decodeMushroomCollections(
        JSON.parse(renderMushroomPublication(authorDirectory)),
      ),
    );
    const { catalog } = mushroomCollectionFacts(publication).units;
    const followup = catalog.get(UnitId.make("synthetic_slate_followup"));
    expect(followup).toMatchObject({
      mechanics: {
        trigger: {
          kind: "deal_sneak_attack_damage",
          sourceUnitId: "synthetic_slate_edge",
        },
      },
    });
    const source = catalog.get(UnitId.make("synthetic_slate_edge"));
    expect(source).toMatchObject({
      mechanics: {
        family: "on_hit_trigger",
        effect: { kind: "add_attack_damage_dice" },
      },
    });

    // The published member carries its provenance at collection level.
    expect(() => decodeUnitRecordSync(source)).toThrow(/provenance/);
  } finally {
    rmSync(authorDirectory, { recursive: true, force: true });
  }
});
