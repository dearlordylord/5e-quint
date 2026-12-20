# Battle domain

Shared terms: [ubiquitous language](../UBIQUITOUS_LANGUAGE.md).
Behavioral requirements: [battle requirements](REQUIREMENTS.md).
Runtime contracts: [Battle runtime](../packages/battle-runtime/README.md).

The following original acceptance remains unqualified:

- Battle-scoped creature identity remains unique and stable across rounds.
  Voluntary turn ownership follows [R1](REQUIREMENTS.md#r1-turn-structure).
- Transactions update all affected participants atomically. Attack, save,
  area, buff and Help shapes retain their requirements in
  [R20–R34](REQUIREMENTS.md#r20-attack-resolution-interrupt-points).
  The original one-to-one healing shape additionally requires resource spend,
  target HP recovery and no interrupt point; that negative remains unqualified.
- Interrupt eligibility includes available reaction, applicable trigger and
  specific range/visibility prerequisites. Nesting, innermost completion,
  reaction ownership and the four timing relationships retain
  [R2–R10](REQUIREMENTS.md#r2-reactions--general-rules).
- Spatial inputs retain reach, threat sets and the facts needed to resolve the
  [Visibility Relation](../UBIQUITOUS_LANGUAGE.md#vision-and-light). The caller
  supplies relevant observations such as distance, cover, sight lines,
  illumination and obscurement for the observer and target at the time of the
  trigger. The battle rules use those facts and creature state without
  inferring positions.
  Reach exits offer eligible Opportunity Attacks before movement completes;
  Help attack proximity is evaluated at the action. The Table decides whether
  verbal or physical assistance for a check is possible. See
  [R22](REQUIREMENTS.md#r22-movement-interrupt-point) and
  [R34–R40](REQUIREMENTS.md#r34-help-action-as-transaction).
- Aura benefits depend on source state. Link teardown retains effects on both
  participants, including grapple expiry, ephemeral Help, mount death/rider
  falling and controlled movement. Controlled and independent mount initiative
  remain distinct; unconditional shared initiative and halved grappler Speed
  are superseded by the original receipt's named RAW evidence.
- Concentration teardown removes source-owned effects on every linked target,
  including resulting secondary propagation, without changing another source's
  effects. See [R30–R33](REQUIREMENTS.md#r30-cross-creature-state-dependencies).

These are acceptance constraints, not newly qualified game rules or evidence
that additional agent instructions improve outcomes.
