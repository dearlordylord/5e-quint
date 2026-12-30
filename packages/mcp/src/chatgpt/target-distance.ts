import type { McpOutputSchema } from "../schema-codec.ts";

type EndsReactionIfImpossible = { readonly endsReactionIfImpossible?: true };

/** The greatest distance a target can have, unless a greater one is an answer too. */
export function distanceLimit(
  request: EndsReactionIfImpossible,
  maximum: number,
): McpOutputSchema {
  return request.endsReactionIfImpossible === true ? {} : { maximum };
}

/** A leap's range is measured from the last target, not from the caster. */
export function spellTargetDistance(
  request: EndsReactionIfImpossible & { readonly rangeFeet: number },
  leap?: object,
): McpOutputSchema {
  if (leap !== undefined) return {};
  return { distanceFeet: distanceLimit(request, request.rangeFeet) };
}
