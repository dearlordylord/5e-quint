// The frozen scenes and the author's own, with other texts for the same rules.
import * as core from "../prototype/core";
import type { Instance } from "../prototype/core";
import { own, ownScenes } from "../prototype/controls";
import { play, rulesIn } from "../prototype/frozen";
import { UNWRITTEN, furtherScenes, scenes } from "../prototype/settings";
import { documents, placesIn } from "../prototype/table";

/** What has begun before a scene stands at a place in the handwritten text. */
const placed =
  (published: ReadonlyMap<string, unknown>) =>
  (one: Instance): Instance => {
    const at = placesIn(documents.get(one.rule)).indexOf(one.at);
    return at < 0
      ? one
      : { ...one, at: placesIn(published.get(one.rule))[at] ?? one.at };
  };
/** The first difference in each scene, or nothing. */
export function everyScene(
  published: ReadonlyMap<string, unknown>,
  wanted: (id: string, rules: readonly string[]) => boolean = () => true,
) {
  return [
    ...[...scenes, ...furtherScenes]
      .filter((scene) => wanted(scene.id, rulesIn(scene)))
      .map((scene) => {
        const { problem } = play(core, scene, { published });
        // Great Weapon Fighting is not written, so this scene stops there.
        const isKnown = problem === `${scene.id} at ${UNWRITTEN[scene.id]}`;
        return {
          ...{ id: scene.id, uses: rulesIn(scene) },
          problem: isKnown ? undefined : problem,
        };
      }),
    ...ownScenes
      .filter(({ id, rules }) =>
        wanted(
          id,
          rules.map(({ rule }) => rule),
        ),
      )
      .map((scene) => ({
        ...{ id: scene.id, uses: scene.rules.map(({ rule }) => rule) },
        problem: own(
          core,
          scene,
          scene.rules.map(placed(published)),
          published,
        ),
      })),
  ];
}
