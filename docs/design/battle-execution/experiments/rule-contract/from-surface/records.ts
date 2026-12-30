// The published Surface records, decoded by Surface's own decoder, and the Units
// that this experiment is about.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";

import { PublishedSrdUnitRecordSchema } from "../../../../../../packages/surface/src/surface/schema.ts";
import { read } from "../prototype/table";

export const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, "../../../../../..");
export const readJson = (path: string): any =>
  JSON.parse(readFileSync(path, "utf8"));

/** What a compiler may see. No id, no name, no text. */
export type Published = Readonly<{
  /** `mastery` belongs to a weapon. Everything else belongs to a creature. */
  kind: string;
  mechanics: any;
}>;
export type Unit = Published &
  Readonly<{
    id: string;
    name: string;
    provenance: { section: string };
    rulesExcerpt: string;
  }>;

const decode = (raw: unknown) =>
  Schema.decodeUnknownSync(PublishedSrdUnitRecordSchema as never)(raw, {
    onExcessProperty: "error",
  }) as Unit;
const surface = readJson(
  join(root, "packages/surface/publication/srd-surface.json"),
);
const units = new Map<string, any>(
  surface.units.map((unit: any) => [unit.id, unit]),
);
const decoded = new Map<string, Unit>();
export function unitOf(id: string): Unit {
  const known = decoded.get(id);
  if (known) return known;
  const raw = units.get(id);
  if (!raw) throw new Error(`Surface publishes no ${id}`);
  const unit = decode(raw);
  decoded.set(id, unit);
  return unit;
}
/** The record with one part changed. Surface must still accept it. */
export function changedUnit(id: string, change: (mechanics: any) => void) {
  const raw = structuredClone(units.get(id));
  change(raw.mechanics);
  return decode(raw);
}

const inventory = readJson(join(here, "../vocabulary/inventory.json"))
  .units as readonly {
  id: string;
  kind: string;
  level: number;
  at: string;
  battle: string;
}[];
/** The battle Units of character levels 1 to 5 that have a record. */
export const catalog: readonly string[] = inventory
  .filter(({ id, battle }) => battle === "yes" && units.has(id))
  .map(({ id }) => id);
export const conditions = inventory.filter(
  ({ id, battle }) => battle === "yes" && !units.has(id),
);
export const levelOf = (id: string) =>
  inventory.find((unit) => unit.id === id)?.level ?? 7;

/** The handwritten rule of a Unit: file, and its id where that differs. */
const written: Readonly<Record<string, string>> = {
  shield: "prototype/rules",
  rogue_uncanny_dodge: "prototype/rules/uncanny_dodge",
  hold_person: "prototype/rules",
  warding_bond: "prototype/rules",
  mastery_graze: "prototype/rules/graze",
  mastery_push: "prototype/neighbours/push",
  flaming_sphere: "prototype/neighbours",
  hellish_rebuke: "prototype/neighbours",
  bane: "prototype/neighbours",
  magic_missile: "prototype/neighbours",
  counterspell: "prototype/further",
  fireball: "prototype/further",
  fire_shield: "prototype/further",
  feather_fall: "prototype/further",
  mastery_nick: "prototype/further/nick",
  feat_savage_attacker: "prototype/further/savage_attacker",
  bless: "prototype/further",
  sanctuary: "prototype/further",
  orc_relentless_endurance: "prototype/further/relentless_endurance",
  monk_unarmored_defense: "third-author",
  barbarian_extra_attack: "third-author",
  shield_of_faith: "third-author",
  entangle: "third-author",
  rogue_second_story_work: "third-author",
  feat_magic_initiate_cleric: "third-author",
  aid: "third-author",
  barbarian_primal_knowledge: "third-author",
  monk_martial_arts: "third-author",
  mastery_topple: "third-author",
  fighter_second_wind: "third-author",
  alter_self: "third-author",
};
export const thirtyOne = Object.keys(written);
export const byThirdAuthor = (id: string) => written[id] === "third-author";
/** Written for the frozen Nick scene and not among the 31. */
export const neighbours: Readonly<Record<string, string>> = {
  rogue_cunning_action: "prototype/neighbours/cunning_action",
  rogue_steady_aim: "prototype/neighbours/steady_aim",
};
/** The handwritten rule, if its author got one that decodes. */
export function handwritten(id: string): any {
  const place = written[id] ?? neighbours[id]!;
  const files = [
    `${place}.json`,
    `${place}/${id}.json`,
    `${place}/rules/${id}.json`,
  ].map((file) => join(here, "..", file));
  const file = files.find((file) => existsSync(file));
  return file && read(readFileSync(file, "utf8"));
}
