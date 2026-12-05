# D&D 5e PHB — project notes

## Package manager

Never use npm.

## npm distribution

The operator publishes
from their authenticated host with `pnpm local-release`; agents use the explicit
`--dry-run` flag when testing the release command. Retain all existing
acceptance gates.

## System-wide design

Make invalid provenance, ownership, support, and derived-state combinations
unrepresentable.

## Authored identity and PHB+ content

Authored record identity and protected expression may appear only at authored catalog/schema/content boundaries, SRD or synthetic
tests, selection/composition boundaries that retain identity chosen elsewhere,
source-authored cross-record references, and explicitly documented
support-profile admission boundaries. Production execution must dispatch on
parsed Surface shape, typed procedure facts, and runtime state—not names, ids,
slugs, or provenance sections. This applies to SRD records too.

## TypeScript conventions

- Parse once at a boundary and pass the narrowed type forward. Boundary adapters
  may accept `unknown`; typed internals must not.
- Return the narrowest available type.
- Brand primitives when they acquire protocol or domain meaning.
- Define fixed domain values as a typed `as const` array and derive the union
  from `typeof VALUES[number]`; never maintain both separately.
- Match literal and discriminated unions with `effect/Match` and
  `Match.exhaustive`. Do not use a `default` branch.

Runtime/domain failures such as absent lookups, unsupported authored data,
invalid tool input, unreadable content, or session conflicts must use `Either`,
`Option`, parser results, or precise discriminated unions rather than
exceptions.

## Rules and formal models

Every modeled rule must trace to local RAW.

## Verification and review

Do not wrap public lock-taking commands in another lock, run raw Turbo,
or call their internal `:body`/`:turbo` scripts.

Direct Quint or filtered MBT commands must use `scripts/with-mbt-lock.sh`;
never nest the broad and MBT wrappers.

## Agent behavior and scoped instructions

Do not write to the memory system unless explicitly asked.

### Background jobs

If a bounded wait returns while
the job is still running, resume that wait without interleaving status probes,
log reads, or sleep/check loops.
